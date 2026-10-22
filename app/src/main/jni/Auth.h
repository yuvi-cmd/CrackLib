// ============================================================
// Auth.h — contract between main.cpp (hook engine) and Auth.cpp
// (server sync). Types + API of the merged auth module.
// ============================================================
// ============================================================================
// arc_crypto.h — SHA-256 + HMAC-SHA256 + hex, no external deps.
// Host-compilable (gtest-free by design; see tests/native/run_native_tests.cpp)
// ============================================================================
#include <cstddef>
#include <cstdint>
#include <string>

namespace arc {

// SHA-256(data) -> out[32]
void sha256(const uint8_t* data, size_t len, uint8_t out[32]);

// HMAC-SHA256(key, msg) -> out[32]
void hmac_sha256(const uint8_t* key, size_t keylen,
                 const uint8_t* msg, size_t msglen,
                 uint8_t out[32]);

// hex <-> bytes (lowercase)
std::string to_hex(const uint8_t* data, size_t len);
bool from_hex(const std::string& hex, std::string& outBytes);  // outBytes = raw bytes

inline std::string sha256_hex(const std::string& s) {
  uint8_t d[32];
  sha256(reinterpret_cast<const uint8_t*>(s.data()), s.size(), d);
  return to_hex(d, 32);
}
inline std::string hmac_hex(const std::string& keyRawBytes, const std::string& msg) {
  uint8_t d[32];
  hmac_sha256(reinterpret_cast<const uint8_t*>(keyRawBytes.data()), keyRawBytes.size(),
              reinterpret_cast<const uint8_t*>(msg.data()), msg.size(), d);
  return to_hex(d, 32);
}
// Constant-time string compare (lengths must match)
bool const_time_eq(const std::string& a, const std::string& b);

// Random bytes from a secure platform source:
//   Android/Linux: /dev/urandom (kernel-grade, stable across targets)
// Returns false if the platform source is unavailable (caller decides policy).
bool random_bytes(uint8_t* buf, size_t n);

}  // namespace arc

// ============================================================================
// arc_json.h — minimal strict JSON parser + tiny writer. No deps.
// Depth-capped; malformed input never crashes (returns false + position).
// ============================================================================
#include <string>
#include <vector>

namespace arcjson {

struct JValue {
  enum Type { NONE, OBJ, ARR, STR, NUM, BOOL, NUL };
  Type t = NONE;
  std::string s;                 // STR content / NUM as raw text
  double num = 0.0;
  bool b = false;
  std::vector<std::pair<std::string, JValue>> kv;
  std::vector<JValue> arr;

  const JValue* find(const char* key) const {
    if (t != OBJ) return nullptr;
    for (const auto& e : kv) if (e.first == key) return &e.second;
    return nullptr;
  }
  std::string str(const char* key, const std::string& fb = "") const {
    const JValue* v = find(key);
    return (v && v->t == STR) ? v->s : fb;
  }
  bool boolean(const char* key, bool fb = false) const {
    const JValue* v = find(key);
    return (v && v->t == BOOL) ? v->b : fb;
  }
  std::string at(size_t i) const { return (t == ARR && i < arr.size()) ? arr[i].s : ""; }
};

// Parse len bytes of JSON into out. Returns false on malformed input (safe).
bool parse(const char* data, size_t len, JValue& out, int* errPos = nullptr);

// Escape a string for embedding in JSON (produces quoted string incl. quotes)
std::string escape(const std::string& raw);

}  // namespace arcjson

// ============================================================================
// arc_state.h — device identity + cached config (persisted JSON state)
// Pure C++ (no JNI): host-testable. Atomic writes, 0600 perms, crash-safe.
// Model: ONE universal lib; identity = 32-hex installation_id (UUID) written
// once; serial.txt published to public Downloads; no tokens: server resolves
// user apps via (installation_id + package_name) → replace_url / lib_name.
// ============================================================================
#include <string>

namespace arcstate {

struct State {
  std::string installation_id;      // 32 hex, fixed on first run
  std::string main_server_url;      // from Download/arc_config.json (bootstrap)
  std::string last_url;             // last applied hook config (replace_url)
  std::string last_lib;             // last applied lib_name ('' = default)
  std::string bind_code;            // 8-char slot code from hack.txt (device ko slot se bind karta hai)
  bool        synced = false;       // server ne device dekha (found=true) — sync done
  bool        hook_enabled = false;

  bool has_identity() const { return installation_id.size() == 32; }
};

// Load from disk; on missing/corrupt file leaves out zeroed (caller regenerates).
bool load_state(const char* path, State& out);

// Atomically persist (tmp file + rename, mode 0600). Returns false on failure.
bool save_state(const char* path, const State& st);

// Fresh installation_id (16 random bytes -> 32 hex) via platform entropy.
bool generate_identity(State& st);

// Read the user-visible bootstrap file (Download/arc_config.json):
// Read the user-visible bootstrap file Download/hack.txt:
//   - sirf unique code (ek line plain text, e.g. "rkvgmen7") — preferred
//   - ya JSON {"code":"...","main_server_url":"..."} (legacy compat)
// main_server_url optional hai (default compiled URL use hoga). Returns true
// jab code ya URL mil jaye — outputs remain touched only on success.
bool load_bootstrap(const char* path, bool allowHttpDev,
                    std::string& outMainServerUrl, std::string* outAppCode);

// Write public serial marker "installation_id=<hex>\n" at «path» (exact file
// path chosen by caller). Creates/truncates, 0644. Returns false on I/O
// failure (caller surfaces "export skipped"; never crashes).
bool export_serial_file(const char* path, const std::string& installation_id);

void set_hook(State& st, const std::string& url, const std::string& lib, bool enabled);

}  // namespace arcstate

// ============================================================================
// arc_registration.h — universal lib client: one POST /api/v1/check cycle
// that maps (device UUID + package name) to the user's app record in the
// CRACK panel. Delivers replace_url + lib_name to the hook engine via one
// sink. No tokens/challenges: identity is the Download/serial.txt UUID.
// ============================================================================
#include <string>

namespace arc {

// hook integrator sink from main.cpp:
//   url      — replace_url from server ('' when disabled) — https only
//   lib_name — hook target lib ('' = keep engine default)
//   enabled  — false ⇒ hook engine falls back to its built-in defaults
using ConfigSinkFn = void (*)(const std::string& url,
                              const std::string& libName,
                              bool enabled);

// main.cpp calls this once BEFORE ArcStartWorker().
void ArcSetConfigSink(ConfigSinkFn sink);

// JNI_OnLoad se VM transfer (injection me VM late aata hai — worker ne dhoondna
// band mat karo; ye direct seed bhi hai)
void ArcSetJvm(JavaVM* vm);

// ArcLog -> file/logcat bridge: main.cpp apna WriteLog (logs.txt) register karta
// hai, taaki sync/CHECK/serial ke saare events user ke Download/logs.txt me bhi
// dikhen (pehle sirf logcat me the).
using ArcLogFn = void (*)(const char* type, const char* msg);
void ArcSetLogFn(ArcLogFn fn);

// logs.txt box-logger (main.cpp me defined — ArcLog se bhi use hota hai)
void WriteLog(const char* type, const char* data);

// Idempotent. Start the background sync worker (one per process).
void ArcStartWorker();

}  // namespace arc
