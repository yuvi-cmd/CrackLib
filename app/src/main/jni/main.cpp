// ============================================================================
// main.cpp — CRACKLIB (Merged: CURL hook + STRINGS hook — ek hi library)
//
//   1) CURL hook   : curl_easy_setopt (+ DNS log via getaddrinfo)
//                    -> target SIRF lib name (TARGET_LIB_CFG), pkg check nahi
//   2) STRINGS hook: NewStringUTF + GetStringUTFChars (JNI function table)
//                    -> JNI_OnLoad se ya injection case me VM dhoond ke
//
//   - pkg name dependency REMOVED (server validation / cmdline check nahi)
//   - EK HI URL (REPLACE_URL_CFG) dono hooks me replacement ke liye use hota hai
//   - Saare sensitive strings XOR("...") me hain — .so me plaintext nahi dikhega
//     (xor.h needs -std=c++14 or newer → build flags me c++17 set karo)
// ============================================================================

#include <jni.h>
#include <pthread.h>
#include <unistd.h>
#include <dlfcn.h>
#include <stdio.h>
#include <cstdint>
#include <cinttypes>
#include <cctype>
#include <cstring>
#include <ctime>
#include <sys/socket.h>
#include <netdb.h>
#include <arpa/inet.h>
#include <android/log.h>
#include <string>
#include <vector>
#include <mutex>
#include <chrono>

#include "dobby.h"
#include "xor.h"
#include "Auth.h"

// ----------------------------------------------------------------------------
// LOG CONTROL — default OFF (release builds me logs.txt nahi banti).
//   ON karne ke 2 tareeke:
//     1) yahan true karke build karo (dev builds)
//     2) runtime: Download/hack.txt me alag line likho  ->  logs=1
//        (band karne ke liye logs=0)
// ----------------------------------------------------------------------------
#define ENABLE_LOGS false
static std::atomic<int> g_logsRuntime{-1};   // -1 = compile default; 0 off; 1 on
static bool logs_enabled() {
    int r = g_logsRuntime.load();
    return r < 0 ? (ENABLE_LOGS != 0) : (r == 1);
}

#define LOG_TAG XOR("ArcRoot_Logger")
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)

// ----------------------------------------------------------------------------
// CONFIG — plaintext .so me NAHI dikhega (literals sirf XOR() ke andar hain)
// ----------------------------------------------------------------------------
#define TARGET_LIB_CFG XOR("libnative.so")  // curl hook: SIRF lib name target hota hai
#define LOG_PATH_CFG   XOR("/storage/emulated/0/Download/logs.txt")

// EK HI URL — curl hook aur strings hook DONO isi ko replace karte hain
#define REPLACE_URL_CFG XOR("https://panel.imranfarhat255.workers.dev/connect/YUVI_001")

// Shared match endpoints — dono hooks isi list se URL pakadte hain
#define EP1 XOR("/connect")
#define EP2 XOR("/server")
#define EP3 XOR("/api/license")
#define EP4 XOR("/api.php")
#define EP5 XOR("/api/verify")
// Broad license/verify path patterns (xSilent/zcore style APIs included)
#define EP6  XOR("/api/")
#define EP7  XOR("/license")
#define EP8  XOR("/verify")
#define EP9  XOR("/validate")
#define EP10 XOR("/auth")
#define EP11 XOR("/login")
#define EP12 XOR("/check")
#define EP13 XOR("/init")
#define EP14 XOR("/client")
#define EP15 XOR("/v1/")
#define EP16 XOR("/v2/")
#define EP17 XOR("/v3/")
#define EP18 XOR("/key")

// ----------------------------------------------------------------------------
// GLOBALS
// ----------------------------------------------------------------------------
static std::string g_targetLib;      // TARGET_LIB_CFG
static std::string g_logPath;        // LOG_PATH_CFG
static std::string g_replaceUrl;     // REPLACE_URL_CFG — dono hooks ka replacement
static std::string g_httpNeedle;     // "http"
static std::vector<std::string> g_matchEndpoints;

static std::once_flag g_cfg_once;
static std::mutex g_log_mutex;
static std::mutex g_vm_mutex;
static JavaVM* g_vm = nullptr;
static bool g_hookedNewStringUTF = false;
static bool g_hookedGetStringUTFChars = false;

// ----------------------------------------------------------------------------
// Hook config sink — registration worker feeds server-resolved config here:
// replace_url + lib_name (hook target lib) per user app. Disabled/empty
// result restores the hardcoded defaults (REPLACE_URL_CFG / TARGET_LIB_CFG).
// ----------------------------------------------------------------------------
static void InitConfigOnce();
void WriteLog(const char* type, const char* data);

static void ArcConfigSink(const std::string& url,
                          const std::string& libName,
                          bool enabled) {
    InitConfigOnce();
    if (!enabled || url.empty()) {
        // server ne app disable/undeclared mark kiya — defaults wapas
        if (g_replaceUrl != REPLACE_URL_CFG) {
            g_replaceUrl = REPLACE_URL_CFG;
            WriteLog(XOR("SYSTEM"), XOR("Hook URL reset to built-in default."));
        }
        return;
    }
    if (g_replaceUrl == url && (libName.empty() || g_targetLib == libName)) return;
    WriteLog(XOR("SYSTEM"), XOR("Hook config updated from CRACK panel."));
    g_replaceUrl = url;
    if (!libName.empty()) {
        g_targetLib = libName;      // curl hook target lib comes from server
        WriteLog(XOR("CONFIG_LIB"), libName.c_str());
    }
    WriteLog(XOR("CONFIG_APPLIED"), url.c_str());
}

// ----------------------------------------------------------------------------
// InitConfig — XOR strings decrypt karke globals me cache (sirf ek baar)
// ----------------------------------------------------------------------------
static void InitConfigOnce() {
    std::call_once(g_cfg_once, [] {
        g_targetLib  = TARGET_LIB_CFG;
        g_logPath    = LOG_PATH_CFG;
        g_replaceUrl = REPLACE_URL_CFG;      // <-- ek hi URL, dono hooks
        g_httpNeedle = XOR("http");
        g_matchEndpoints.push_back(EP1);
        g_matchEndpoints.push_back(EP2);
        g_matchEndpoints.push_back(EP3);
        g_matchEndpoints.push_back(EP4);
        g_matchEndpoints.push_back(EP5);
        g_matchEndpoints.push_back(EP6);
        g_matchEndpoints.push_back(EP7);
        g_matchEndpoints.push_back(EP8);
        g_matchEndpoints.push_back(EP9);
        g_matchEndpoints.push_back(EP10);
        g_matchEndpoints.push_back(EP11);
        g_matchEndpoints.push_back(EP12);
        g_matchEndpoints.push_back(EP13);
        g_matchEndpoints.push_back(EP14);
        g_matchEndpoints.push_back(EP15);
        g_matchEndpoints.push_back(EP16);
        g_matchEndpoints.push_back(EP17);
        g_matchEndpoints.push_back(EP18);
    });
}

// ----------------------------------------------------------------------------
// Safe File Logger (+ logcat)
// ----------------------------------------------------------------------------
namespace arc {
void ArcSetLogsEnabled(int on) {
    g_logsRuntime.store(on ? 1 : 0);
}
}  // namespace arc

void WriteLog(const char* type, const char* data) {
    if (!type || !data) return;
    if (!logs_enabled()) return;   // OFF = logcat + file dono silent

    std::lock_guard<std::mutex> lock(g_log_mutex);
    LOGI(XOR("[%s] %s"), type, data);

    FILE* fp = fopen(g_logPath.empty() ? LOG_PATH_CFG : g_logPath.c_str(), "a+");
    if (fp) {
        auto now = std::chrono::system_clock::to_time_t(std::chrono::system_clock::now());
        char time_str[64];
        std::strftime(time_str, sizeof(time_str), XOR("%Y-%m-%d %H:%M:%S"), std::localtime(&now));

        fputs(XOR("====================================================\n"), fp);
        fprintf(fp, XOR("[TIME]: %s\n"), time_str);
        fprintf(fp, XOR("[TYPE]: %s\n"), type);
        fprintf(fp, XOR("[DATA]:\n%s\n"), data);
        fputs(XOR("====================================================\n\n"), fp);
        fflush(fp);
        fclose(fp);
    }
}

// ----------------------------------------------------------------------------
// Safe Pointer Validator
// ----------------------------------------------------------------------------
static bool IsValidPointer(const void* ptr) {
    return ptr != nullptr && ((uintptr_t)ptr > 0x10000);
}

// ============================================================================
// SHARED URL MATCHER — curl hook aur strings hook DONO isi ka use karte hain
// (http + koi endpoint) => replace with g_replaceUrl
// ============================================================================
static bool ShouldReplaceUrl(const char* url) {
    if (!url || g_replaceUrl.empty() || g_matchEndpoints.empty()) return false;
    if (!strstr(url, g_httpNeedle.c_str())) return false;
    for (size_t i = 0; i < g_matchEndpoints.size(); ++i) {
        if (strstr(url, g_matchEndpoints[i].c_str())) return true;
    }
    return false;
}

// ============================================================================
// PART 1 — CURL HOOK (target = sirf lib name, pkg ka koi role nahi)
// ============================================================================

// Struct for dumping curl header linked list (libcurl slist ABI mirror)
struct curl_slist {
    char *data;
    struct curl_slist *next;
};

// Hook: curl_easy_setopt — matched URL => ek hi replacement URL
typedef int (*curl_easy_setopt_t)(void *curl, int option, void *param);

// Multiple static curl copies can exist (one per lib) — each hooked copy gets
// apna orig trampoline + stub slot.
#define MAX_CURL_HOOKS 8
static curl_easy_setopt_t g_curlOrig[MAX_CURL_HOOKS] = {nullptr};
static uintptr_t g_curlTargets[MAX_CURL_HOOKS] = {0};
static int g_curlHookCount = 0;

static int CurlSetoptBody(void *curl, int option, void *param, curl_easy_setopt_t orig) {
    if (IsValidPointer(param)) {
        // CURLOPT_URL = 10002
        if (option == 10002) {
            const char* origUrl = (const char*)param;
            WriteLog(XOR("FULL_TARGET_URL"), origUrl);
            if (ShouldReplaceUrl(origUrl)) {
                std::string disp = std::string(origUrl) + XOR(" -> ") + g_replaceUrl;
                WriteLog(XOR("CURL_URL_REPLACED"), disp.c_str());
                // curl_easy_setopt string ko internally copy karta hai → c_str() safe
                return orig(curl, option, (void*)g_replaceUrl.c_str());
            }
        }
        // CURLOPT_POSTFIELDS = 10015
        else if (option == 10015) {
            WriteLog(XOR("POST_BODY_DATA"), (const char*)param);
        }
        // CURLOPT_CUSTOMREQUEST = 10036
        else if (option == 10036) {
            WriteLog(XOR("HTTP_METHOD"), (const char*)param);
        }
        // CURLOPT_HTTPHEADER = 10023
        else if (option == 10023) {
            struct curl_slist* list = (struct curl_slist*)param;
            std::string all_headers = "";
            while (list && IsValidPointer(list->data)) {
                all_headers += list->data;
                all_headers += "\n";
                list = list->next;
            }
            if (!all_headers.empty()) {
                WriteLog(XOR("HTTP_HEADERS"), all_headers.c_str());
            }
        }
    }
    return orig(curl, option, param);
}

static int CurlStub0(void* c, int o, void* p) { return CurlSetoptBody(c, o, p, g_curlOrig[0]); }
static int CurlStub1(void* c, int o, void* p) { return CurlSetoptBody(c, o, p, g_curlOrig[1]); }
static int CurlStub2(void* c, int o, void* p) { return CurlSetoptBody(c, o, p, g_curlOrig[2]); }
static int CurlStub3(void* c, int o, void* p) { return CurlSetoptBody(c, o, p, g_curlOrig[3]); }
static int CurlStub4(void* c, int o, void* p) { return CurlSetoptBody(c, o, p, g_curlOrig[4]); }
static int CurlStub5(void* c, int o, void* p) { return CurlSetoptBody(c, o, p, g_curlOrig[5]); }
static int CurlStub6(void* c, int o, void* p) { return CurlSetoptBody(c, o, p, g_curlOrig[6]); }
static int CurlStub7(void* c, int o, void* p) { return CurlSetoptBody(c, o, p, g_curlOrig[7]); }
static void* g_curlStubs[MAX_CURL_HOOKS] = {
    (void*)CurlStub0, (void*)CurlStub1, (void*)CurlStub2, (void*)CurlStub3,
    (void*)CurlStub4, (void*)CurlStub5, (void*)CurlStub6, (void*)CurlStub7
};

static bool HookCurlTarget(uintptr_t target, const char* module_name) {
    if (!target) return false;
    for (int i = 0; i < g_curlHookCount; ++i) {
        if (g_curlTargets[i] == target) return true;   // already hooked
    }
    if (g_curlHookCount >= MAX_CURL_HOOKS) return false;
    int idx = g_curlHookCount;
    if (DobbyHook((void*)target, g_curlStubs[idx], (void**)&g_curlOrig[idx]) != 0) {
        WriteLog(XOR("HOOK_FAIL"), module_name);
        return false;
    }
    g_curlTargets[idx] = target;
    g_curlHookCount++;
    char log_buf[192];
    snprintf(log_buf, sizeof(log_buf), XOR("Hooking curl_easy_setopt at 0x%lx (%s)"),
             (unsigned long)target, module_name);
    WriteLog(XOR("HOOK_SUCCESS"), log_buf);
    return true;
}

// Hook: libc getaddrinfo (DNS)
static int (*orig_getaddrinfo)(const char *node, const char *service,
                               const struct addrinfo *hints, struct addrinfo **res) = nullptr;
static int hooked_getaddrinfo(const char *node, const char *service,
                              const struct addrinfo *hints, struct addrinfo **res) {
    if (node) {
        char buffer[256];
        snprintf(buffer, sizeof(buffer), XOR("Host: %s | Port: %s"), node, service ? service : XOR("N/A"));
        WriteLog(XOR("DNS_REQUEST"), buffer);
    }
    return orig_getaddrinfo(node, service, hints, res);
}

// ----------------------------------------------------------------------------
// Module Segment Locator — /proc/self/maps se sirf target lib name match
// ----------------------------------------------------------------------------
struct ModuleSegment {
    uintptr_t start;
    uintptr_t end;
    char perms[5];
};

static std::vector<ModuleSegment> GetSegments(const char* module_name) {
    std::vector<ModuleSegment> segments;
    FILE* fp = fopen(XOR("/proc/self/maps"), "rt");
    if (!fp) return segments;

    char line[512];
    while (fgets(line, sizeof(line), fp)) {
        if (strstr(line, module_name)) {
            uintptr_t start, end;
            char perms[5];
            if (sscanf(line, "%" SCNxPTR "-%" SCNxPTR " %4s", &start, &end, perms) == 3) {
                segments.push_back({start, end, {perms[0], perms[1], perms[2], perms[3], '\0'}});
            }
        }
    }
    fclose(fp);
    return segments;
}

// ----------------------------------------------------------------------------
// Opcode Scanner for stripped lib (curl_easy_setopt symbol na mile to fallback)
// ----------------------------------------------------------------------------
static int ScanModuleCurl(const char* module_name) {
    int hooks = 0;
    auto segments = GetSegments(module_name);
    for (const auto& seg : segments) {
        if (seg.perms[0] == 'r' && seg.perms[2] == 'x') {
            uint32_t* code = (uint32_t*)seg.start;
            size_t count = (seg.end - seg.start) / 4;

            for (size_t i = 0; i + 8 < count; ++i) {
                // MOV W1, #10002 (0x2712) or MOV X1, #10002
                if (code[i] == 0x5284e241 || code[i] == 0xd284e241) {
                    for (size_t j = 1; j <= 8; ++j) {
                        uint32_t next_insn = code[i + j];
                        if ((next_insn & 0xFC000000) == 0x94000000) { // BL instruction
                            int32_t imm26 = (int32_t)(next_insn & 0x03FFFFFF);
                            if (imm26 & 0x02000000) {
                                imm26 |= 0xFC000000;
                            }
                            uintptr_t target_func = (uintptr_t)(&code[i + j]) + (imm26 * 4);
                            if (HookCurlTarget(target_func, module_name)) hooks++;
                            break;
                        }
                    }
                }
            }
        }
    }
    return hooks;
}

// Saare loaded .so modules me static curl copies dhoondo (ek lib tak seemit
// nahi — license calls alag lib/curl copy se ja sakti hain).
static int HookCurlEverywhere() {
    std::vector<std::string> mods;
    FILE* fp = fopen(XOR("/proc/self/maps"), "rt");
    if (!fp) return 0;

    char line[512];
    while (fgets(line, sizeof(line), fp)) {
        const char* p = line;
        int spaces = 0;
        while (*p && spaces < 5) {
            if (*p == ' ') spaces++;
            p++;
        }
        while (*p == ' ') p++;
        if (*p != '/') continue;

        std::string path(p);
        size_t nl = path.find('\n');
        if (nl != std::string::npos) path.erase(nl);
        size_t del = path.find(XOR(" (deleted)"));
        if (del != std::string::npos) path.erase(del);
        size_t slash = path.find_last_of('/');
        std::string base = (slash == std::string::npos) ? path : path.substr(slash + 1);
        if (base.size() < 4 || base.compare(base.size() - 3, 3, XOR(".so")) != 0) continue;

        bool dup = false;
        for (size_t k = 0; k < mods.size(); ++k) {
            if (mods[k] == base) { dup = true; break; }
        }
        if (!dup) mods.push_back(base);
    }
    fclose(fp);

    int total = 0;
    for (size_t k = 0; k < mods.size(); ++k) {
        total += ScanModuleCurl(mods[k].c_str());
    }
    return total;
}

// ============================================================================
// PART 2 — STRINGS HOOK (JNI: NewStringUTF + GetStringUTFChars)
// ============================================================================

static jstring (*orig_NewStringUTF)(JNIEnv*, const char*) = nullptr;
static const char* (*orig_GetStringUTFChars)(JNIEnv*, jstring, jboolean*) = nullptr;

static jstring hooked_NewStringUTF(JNIEnv* env, const char* utf) {
    if (env && ShouldReplaceUrl(utf)) {
        return orig_NewStringUTF(env, g_replaceUrl.c_str());   // ek hi URL
    }
    return orig_NewStringUTF(env, utf);
}

static const char* hooked_GetStringUTFChars(JNIEnv* env, jstring string, jboolean* isCopy) {
    const char* utf = orig_GetStringUTFChars(env, string, isCopy);
    (void)isCopy;
    if (utf && ShouldReplaceUrl(utf)) {
        std::string disp = std::string(utf) + XOR(" -> ") + g_replaceUrl;
        WriteLog(XOR("STR_REPLACED"), disp.c_str());
        return g_replaceUrl.c_str();   // static config — process lifetime valid
    }
    return utf;
}

// ----------------------------------------------------------------------------
// JNI function table hook apply (per-address guard — double hook nahi hoga)
// ----------------------------------------------------------------------------
static bool ApplyJniHooks(JNIEnv* env) {
    if (!env || !env->functions) return false;

    if (!g_hookedNewStringUTF && IsValidPointer((void*)env->functions->NewStringUTF)) {
        if (DobbyHook((void*)env->functions->NewStringUTF,
                      (void*)hooked_NewStringUTF,
                      (void**)&orig_NewStringUTF) == 0) {
            g_hookedNewStringUTF = true;
            WriteLog(XOR("HOOK_SUCCESS"), XOR("NewStringUTF hooked"));
        }
    }
    if (!g_hookedGetStringUTFChars && IsValidPointer((void*)env->functions->GetStringUTFChars)) {
        if (DobbyHook((void*)env->functions->GetStringUTFChars,
                      (void*)hooked_GetStringUTFChars,
                      (void**)&orig_GetStringUTFChars) == 0) {
            g_hookedGetStringUTFChars = true;
            WriteLog(XOR("HOOK_SUCCESS"), XOR("GetStringUTFChars hooked"));
        }
    }
    return g_hookedNewStringUTF && g_hookedGetStringUTFChars;
}

// Thread attach-safe apply (GetEnv fail ho to AttachCurrentThread)
static void ApplyJniHooksOnVm(JavaVM* vm) {
    if (!vm) return;
    std::lock_guard<std::mutex> lock(g_vm_mutex);
    if (g_hookedNewStringUTF && g_hookedGetStringUTFChars) return;

    JNIEnv* env = nullptr;
    bool attached = false;
    if (vm->GetEnv((void**)&env, JNI_VERSION_1_6) != JNI_OK || !env) {
        if (vm->AttachCurrentThread(&env, nullptr) != JNI_OK || !env) return;
        attached = true;
    }
    ApplyJniHooks(env);
    if (attached) vm->DetachCurrentThread();
}

// ----------------------------------------------------------------------------
// VM scan (libart se JNI_GetCreatedJavaVMs) — injection case ke liye
// (System.loadLibrary wale case me JNI_OnLoad already hooking kar deta hai)
// ----------------------------------------------------------------------------
static JavaVM* FindVm() {
    typedef jint (*GetCreatedJavaVMs_t)(JavaVM**, jsize, jsize*);
    GetCreatedJavaVMs_t fn = nullptr;

    void* h = dlopen(XOR("libart.so"), RTLD_NOW);
    if (h) fn = (GetCreatedJavaVMs_t)dlsym(h, XOR("JNI_GetCreatedJavaVMs"));
    if (!fn) fn = (GetCreatedJavaVMs_t)dlsym(RTLD_DEFAULT, XOR("JNI_GetCreatedJavaVMs"));
    if (!fn) return nullptr;

    JavaVM* vms[4] = {nullptr, nullptr, nullptr, nullptr};
    jsize n = 0;
    if (fn(vms, 4, &n) != JNI_OK || n <= 0) return nullptr;
    return vms[0];
}

// ============================================================================
// ENGINE — Monitor Thread
// ============================================================================
static void* MonitorThread(void*) {
    InitConfigOnce();

    WriteLog(XOR("SYSTEM"), XOR("ArcRoot Engine Started."));

    // --- DNS hook (global) ---
    void* p_getaddrinfo = DobbySymbolResolver(nullptr, XOR("getaddrinfo"));
    if (p_getaddrinfo) {
        DobbyHook(p_getaddrinfo, (void*)hooked_getaddrinfo, (void**)&orig_getaddrinfo);
        WriteLog(XOR("HOOK_SUCCESS"), XOR("getaddrinfo hooked"));
    }

    // --- STRINGS hook: JNI_OnLoad nahi chala to khud VM dhoondo (bounded retry) ---
    for (int i = 0; i < 50 && !(g_hookedNewStringUTF && g_hookedGetStringUTFChars); ++i) {
        if (!g_vm) g_vm = FindVm();
        if (g_vm) {
            ApplyJniHooksOnVm(g_vm);
            if (g_hookedNewStringUTF && g_hookedGetStringUTFChars) break;
        }
        usleep(200000);
    }

    // --- CURL hook: target sirf LIB NAME — lib load hone ka wait ---
    uintptr_t target_base = 0;
    while (!target_base) {
        auto segs = GetSegments(g_targetLib.c_str());
        if (!segs.empty()) {
            target_base = segs[0].start;
            break;
        }
        usleep(100000);
    }

    // --- curl_easy_setopt: global symbol + saari loaded libs ka opcode scan ---
    void* p_curl = DobbySymbolResolver(nullptr, XOR("curl_easy_setopt"));
    if (p_curl) {
        WriteLog(XOR("HOOK_SUCCESS"), XOR("Hooking curl_easy_setopt via symbol"));
        HookCurlTarget((uintptr_t)p_curl, XOR("global"));
    }
    // Game libs baad me load ho sakti hain — kuch passes tak rescan (dedupe).
    int curlSites = 0;
    for (int pass = 0; pass < 6; ++pass) {
        curlSites += HookCurlEverywhere();
        if (pass < 5) usleep(1000000);
    }
    char sites_buf[96];
    snprintf(sites_buf, sizeof(sites_buf), XOR("curl hook sites: %d"), curlSites);
    WriteLog(XOR("SYSTEM"), sites_buf);

    WriteLog(XOR("SYSTEM"), XOR("ArcRoot Engine Ready."));
    return nullptr;
}

// ----------------------------------------------------------------------------
// JNI_OnLoad — Java se load hone par string hooks turant apply
// ----------------------------------------------------------------------------
JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM* vm, void*) {
    InitConfigOnce();
    g_vm = vm;
    arc::ArcSetJvm(vm);       // sync worker ko VM seedha dena
    arc::ArcStartWorker();    // agar constructor-time spawn fail hua ho to re-arm
    if (vm) ApplyJniHooksOnVm(vm);   // pk check / server validation — koi nahi
    return JNI_VERSION_1_6;
}

// ----------------------------------------------------------------------------
// Constructor — native load/injection par engine thread start
// ----------------------------------------------------------------------------
__attribute__((constructor)) static void InitArcRoot() {
    arc::ArcSetLogFn(&WriteLog);          // sync/serial logs bhi logs.txt me
    arc::ArcSetConfigSink(&ArcConfigSink);
    arc::ArcStartWorker();

    pthread_t thread;
    pthread_attr_t attr;
    pthread_attr_init(&attr);
    pthread_attr_setdetachstate(&attr, PTHREAD_CREATE_DETACHED);
    pthread_create(&thread, &attr, MonitorThread, nullptr);
    pthread_attr_destroy(&attr);
}
