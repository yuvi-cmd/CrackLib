// ============================================================
// Auth.cpp — universal lib client + helpers (all-in-one):
//   crypto (SHA-256/HMAC/hex/urandom), strict JSON, state store,
//   one POST /api/v1/check cycle -> hook config sink.
//   identity: Download/serial.txt (+arc_config.json override),
//   libnative.so default -> server lib_name per-user overrides.
// ============================================================
#include <cstdio>
#include <cstring>
#include <cerrno>
#include <fcntl.h>
#include <unistd.h>
#include <cstdlib>
#include <ctime>
#include <sys/stat.h>
#include <jni.h>
#include <android/log.h>
#include <pthread.h>
#include <dlfcn.h>
#include <atomic>
#include <mutex>
#include <string>
#include <vector>
#include <sys/time.h>
#include "xor.h"
#include "Auth.h"

// ============================================================================
// arc_crypto.cpp — SHA-256 + HMAC-SHA256 + hex + /dev/urandom. No deps.
// ============================================================================




#ifdef __ANDROID__


#else


#endif

namespace arc {

// ------------------------------ SHA-256 ------------------------------------
namespace {

struct Sha256Ctx {
  uint32_t h[8];
  uint64_t bitlen;
  uint8_t  buf[64];
  size_t   buflen;
};

const uint32_t K[64] = {
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
};

inline uint32_t rotr(uint32_t x, uint32_t n) { return (x >> n) | (x << (32 - n)); }
inline uint32_t ch(uint32_t x, uint32_t y, uint32_t z)  { return (x & y) ^ (~x & z); }
inline uint32_t maj(uint32_t x, uint32_t y, uint32_t z) { return (x & y) ^ (x & z) ^ (y & z); }
inline uint32_t bsig0(uint32_t x) { return rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22); }
inline uint32_t bsig1(uint32_t x) { return rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25); }
inline uint32_t ssig0(uint32_t x) { return rotr(x, 7) ^ rotr(x, 18) ^ (x >> 3); }
inline uint32_t ssig1(uint32_t x) { return rotr(x, 17) ^ rotr(x, 19) ^ (x >> 10); }

void sha256_init(Sha256Ctx& c) {
  c.h[0] = 0x6a09e667; c.h[1] = 0xbb67ae85; c.h[2] = 0x3c6ef372; c.h[3] = 0xa54ff53a;
  c.h[4] = 0x510e527f; c.h[5] = 0x9b05688c; c.h[6] = 0x1f83d9ab; c.h[7] = 0x5be0cd19;
  c.bitlen = 0; c.buflen = 0;
}

void sha256_block(Sha256Ctx& c, const uint8_t* p) {
  uint32_t w[64];
  for (int i = 0; i < 16; ++i) {
    w[i] = (uint32_t)p[i * 4] << 24 | (uint32_t)p[i * 4 + 1] << 16 |
           (uint32_t)p[i * 4 + 2] << 8 | (uint32_t)p[i * 4 + 3];
  }
  for (int i = 16; i < 64; ++i) w[i] = ssig1(w[i - 2]) + w[i - 7] + ssig0(w[i - 15]) + w[i - 16];

  uint32_t a = c.h[0], b = c.h[1], cc = c.h[2], d = c.h[3];
  uint32_t e = c.h[4], f = c.h[5], g = c.h[6], h = c.h[7];
  for (int i = 0; i < 64; ++i) {
    uint32_t t1 = h + bsig1(e) + ch(e, f, g) + K[i] + w[i];
    uint32_t t2 = bsig0(a) + maj(a, b, cc);
    h = g; g = f; f = e; e = d + t1;
    d = cc; cc = b; b = a; a = t1 + t2;
  }
  c.h[0] += a; c.h[1] += b; c.h[2] += cc; c.h[3] += d;
  c.h[4] += e; c.h[5] += f; c.h[6] += g; c.h[7] += h;
}

void sha256_update(Sha256Ctx& c, const uint8_t* data, size_t len) {
  c.bitlen += (uint64_t)len * 8;
  if (c.buflen) {
    size_t need = 64 - c.buflen;
    size_t take = len < need ? len : need;
    std::memcpy(c.buf + c.buflen, data, take);
    c.buflen += take; data += take; len -= take;
    if (c.buflen == 64) { sha256_block(c, c.buf); c.buflen = 0; }
  }
  while (len >= 64) { sha256_block(c, data); data += 64; len -= 64; }
  if (len) { std::memcpy(c.buf, data, len); c.buflen = len; }
}

void sha256_final(Sha256Ctx& c, uint8_t out[32]) {
  uint64_t bits = c.bitlen;
  uint8_t pad = 0x80;
  sha256_update(c, &pad, 1);
  uint8_t z = 0;
  while (c.buflen != 56) sha256_update(c, &z, 1);
  uint8_t lenb[8];
  for (int i = 0; i < 8; ++i) lenb[i] = (uint8_t)(bits >> (56 - i * 8));
  sha256_update(c, lenb, 8);
  for (int i = 0; i < 8; ++i) {
    out[i * 4]     = (uint8_t)(c.h[i] >> 24);
    out[i * 4 + 1] = (uint8_t)(c.h[i] >> 16);
    out[i * 4 + 2] = (uint8_t)(c.h[i] >> 8);
    out[i * 4 + 3] = (uint8_t)(c.h[i]);
  }
}

}  // namespace

void sha256(const uint8_t* data, size_t len, uint8_t out[32]) {
  Sha256Ctx c;
  sha256_init(c);
  sha256_update(c, data, len);
  sha256_final(c, out);
}

void hmac_sha256(const uint8_t* key, size_t keylen,
                 const uint8_t* msg, size_t msglen,
                 uint8_t out[32]) {
  uint8_t k[64];
  std::memset(k, 0, sizeof(k));
  if (keylen > 64) {
    sha256(key, keylen, k);       // long keys are hashed to 32 bytes
  } else {
    std::memcpy(k, key, keylen);
  }

  uint8_t ipad[64], opad[64];
  for (int i = 0; i < 64; ++i) { ipad[i] = k[i] ^ 0x36; opad[i] = k[i] ^ 0x5c; }

  uint8_t inner[32];
  Sha256Ctx c;
  sha256_init(c);
  sha256_update(c, ipad, 64);
  sha256_update(c, msg, msglen);
  sha256_final(c, inner);

  sha256_init(c);
  sha256_update(c, opad, 64);
  sha256_update(c, inner, 32);
  sha256_final(c, out);
}

// ------------------------------ hex ----------------------------------------
std::string to_hex(const uint8_t* data, size_t len) {
  static const char* digits = "0123456789abcdef";
  std::string out;
  out.resize(len * 2);
  for (size_t i = 0; i < len; ++i) {
    out[i * 2] = digits[data[i] >> 4];
    out[i * 2 + 1] = digits[data[i] & 0xF];
  }
  return out;
}

static int hexval(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

bool from_hex(const std::string& hex, std::string& out) {
  if (hex.size() % 2 != 0) return false;
  out.clear();
  out.reserve(hex.size() / 2);
  for (size_t i = 0; i < hex.size(); i += 2) {
    int hi = hexval(hex[i]), lo = hexval(hex[i + 1]);
    if (hi < 0 || lo < 0) return false;
    out.push_back((char)((hi << 4) | lo));
  }
  return true;
}

bool const_time_eq(const std::string& a, const std::string& b) {
  if (a.size() != b.size()) return false;
  volatile uint8_t r = 0;
  for (size_t i = 0; i < a.size(); ++i) r |= (uint8_t)a[i] ^ (uint8_t)b[i];
  return r == 0;
}

// ------------------------------ entropy ------------------------------------
bool random_bytes(uint8_t* buf, size_t n) {
  if (!buf || n == 0) return false;
#if defined(__ANDROID__) || defined(__linux__)
  int fd = open("/dev/urandom", O_RDONLY);
  if (fd < 0) return false;
  size_t got = 0;
  while (got < n) {
    ssize_t r = read(fd, buf + got, n - got);
    if (r <= 0) { if (errno == EINTR) continue; close(fd); return false; }
    got += (size_t)r;
  }
  close(fd);
  return true;
#else
  // host fallback for tests: via stdio on non-Linux platforms (not used on Android)
  FILE* f = fopen("/dev/urandom", "rb");
  if (!f) return false;
  size_t got = fread(buf, 1, n, f);
  fclose(f);
  return got == n;
#endif
}

}  // namespace arc

// ============================================================================
// arc_json.cpp — minimal strict JSON parser (RFC 8259 subset) + escaper.
// fails on trailing content; depth cap 32; surrogate handling; no allocation bombs
// ============================================================================



namespace arcjson {

namespace {

struct Parser {
  const char* d;
  size_t n;
  size_t i = 0;
  int depth = 0;

  explicit Parser(const char* data, size_t len) : d(data), n(len) {}
  bool eof() const { return i >= n; }
  char peek() const { return i < n ? d[i] : '\0'; }
  void skip_ws() {
    while (i < n && (d[i] == ' ' || d[i] == '\t' || d[i] == '\n' || d[i] == '\r')) ++i;
  }
  bool bump(char c) {
    if (i < n && d[i] == c) { ++i; return true; }
    return false;
  }
  bool lit(const char* s, size_t m) {
    if (i + m <= n && std::memcmp(d + i, s, m) == 0) { i += m; return true; }
    return false;
  }
  void utf8_push(JValue& str, uint32_t cp) const {
    if (cp < 0x80) str.s.push_back((char)cp);
    else if (cp < 0x800) {
      str.s.push_back((char)(0xC0 | (cp >> 6)));
      str.s.push_back((char)(0x80 | (cp & 0x3F)));
    } else if (cp < 0x10000) {
      str.s.push_back((char)(0xE0 | (cp >> 12)));
      str.s.push_back((char)(0x80 | ((cp >> 6) & 0x3F)));
      str.s.push_back((char)(0x80 | (cp & 0x3F)));
    } else {
      str.s.push_back((char)(0xF0 | (cp >> 18)));
      str.s.push_back((char)(0x80 | ((cp >> 12) & 0x3F)));
      str.s.push_back((char)(0x80 | ((cp >> 6) & 0x3F)));
      str.s.push_back((char)(0x80 | (cp & 0x3F)));
    }
  }
  bool hex_quad(uint32_t& v) {
    if (i + 4 > n) return false;
    v = 0;
    for (int k = 0; k < 4; ++k) {
      char c = d[i++];
      v <<= 4;
      if (c >= '0' && c <= '9') v |= (uint32_t)(c - '0');
      else if (c >= 'a' && c <= 'f') v |= (uint32_t)(c - 'a' + 10);
      else if (c >= 'A' && c <= 'F') v |= (uint32_t)(c - 'A' + 10);
      else return false;
    }
    return true;
  }
  bool parse_string(JValue& out) {
    if (!bump('"')) return false;
    while (i < n) {
      unsigned char c = (unsigned char)d[i];
      if (c == '"') { ++i; return true; }
      if (c == '\\') {
        ++i;
        if (i >= n) return false;
        char e = d[i++];
        switch (e) {
          case '"': out.s.push_back('"'); break;
          case '\\': out.s.push_back('\\'); break;
          case '/': out.s.push_back('/'); break;
          case 'b': out.s.push_back('\b'); break;
          case 'f': out.s.push_back('\f'); break;
          case 'n': out.s.push_back('\n'); break;
          case 'r': out.s.push_back('\r'); break;
          case 't': out.s.push_back('\t'); break;
          case 'u': {
            uint32_t a;
            if (!hex_quad(a)) return false;
            uint32_t cp = a;
            if (a >= 0xD800 && a <= 0xDBFF) {           // surrogate pair
              if (i + 1 >= n || d[i] != '\\' || d[i + 1] != 'u') return false;
              i += 2;
              uint32_t b;
              if (!hex_quad(b)) return false;
              if (b < 0xDC00 || b > 0xDFFF) return false;
              cp = 0x10000 + ((a - 0xD800) << 10) + (b - 0xDC00);
            } else if (a >= 0xDC00 && a <= 0xDFFF) {
              return false;                              // unpaired low surrogate
            }
            utf8_push(out, cp);
            break;
          }
          default: return false;
        }
        continue;
      }
      if (c < 0x20) return false;                        // raw control chars rejected
      out.s.push_back((char)c);
      ++i;
    }
    return false;
  }
  bool parse_number(JValue& out) {
    size_t s = i;
    if (i < n && d[i] == '-') ++i;
    if (i >= n || d[i] < '0' || d[i] > '9') return false;
    if (d[i] == '0') ++i;
    else while (i < n && d[i] >= '0' && d[i] <= '9') ++i;
    if (i < n && d[i] == '.') {
      ++i;
      if (i >= n || d[i] < '0' || d[i] > '9') return false;
      while (i < n && d[i] >= '0' && d[i] <= '9') ++i;
    }
    if (i < n && (d[i] == 'e' || d[i] == 'E')) {
      ++i;
      if (i < n && (d[i] == '+' || d[i] == '-')) ++i;
      if (i >= n || d[i] < '0' || d[i] > '9') return false;
      while (i < n && d[i] >= '0' && d[i] <= '9') ++i;
    }
    out.s.assign(d + s, i - s);
    out.num = std::strtod(out.s.c_str(), nullptr);
    out.t = JValue::NUM;
    return true;
  }
  bool parse_value(JValue& out) {
    if (++depth > 32) return false;                      // depth cap
    skip_ws();
    char c = peek();
    bool r;
    if (c == '{') r = parse_obj(out);
    else if (c == '[') r = parse_arr(out);
    else if (c == '"') { out.t = JValue::STR; r = parse_string(out); }
    else if (c == 't') { out.t = JValue::BOOL; out.b = true; r = lit("true", 4); }
    else if (c == 'f') { out.t = JValue::BOOL; out.b = false; r = lit("false", 5); }
    else if (c == 'n') { out.t = JValue::NUL; r = lit("null", 4); }
    else r = parse_number(out);
    --depth;
    return r;
  }
  bool parse_obj(JValue& out) {
    ++depth;
    if (!bump('{')) { --depth; return false; }
    out.t = JValue::OBJ;
    skip_ws();
    if (bump('}')) { --depth; return true; }
    for (;;) {
      skip_ws();
      JValue key;
      if (!parse_string(key)) { --depth; return false; }
      skip_ws();
      if (!bump(':')) { --depth; return false; }
      JValue v;
      if (!parse_value(v)) { --depth; return false; }
      if (out.kv.size() < 128) out.kv.push_back({key.s, std::move(v)});  // cap keys
      skip_ws();
      if (bump(',')) continue;
      if (bump('}')) { --depth; return true; }
      { --depth; return false; }
    }
  }
  bool parse_arr(JValue& out) {
    ++depth;
    if (!bump('[')) { --depth; return false; }
    out.t = JValue::ARR;
    skip_ws();
    if (bump(']')) { --depth; return true; }
    for (;;) {
      JValue v;
      if (!parse_value(v)) { --depth; return false; }
      if (out.arr.size() < 128) out.arr.push_back(std::move(v));          // cap items
      skip_ws();
      if (bump(',')) continue;
      if (bump(']')) { --depth; return true; }
      { --depth; return false; }
    }
  }
};

}  // namespace

bool parse(const char* data, size_t len, JValue& out, int* errPos) {
  out = JValue();
  if (!data || len == 0) { if (errPos) *errPos = 0; return false; }
  Parser p(data, len);
  if (!p.parse_value(out) || p.depth != 0) { if (errPos) *errPos = (int)p.i; return false; }
  p.skip_ws();
  if (p.i != len) { if (errPos) *errPos = (int)p.i; return false; }      // trailing garbage
  if (errPos) *errPos = -1;
  return true;
}

std::string escape(const std::string& raw) {
  static const char* hexd = "0123456789abcdef";
  std::string out = "\"";
  for (size_t i = 0; i < raw.size(); ++i) {
    unsigned char c = (unsigned char)raw[i];
    switch (c) {
      case '"': out += "\\\""; break;
      case '\\': out += "\\\\"; break;
      case '\b': out += "\\b"; break;
      case '\f': out += "\\f"; break;
      case '\n': out += "\\n"; break;
      case '\r': out += "\\r"; break;
      case '\t': out += "\\t"; break;
      default:
        if (c < 0x20) {
          out += "\\u00";
          out += hexd[c >> 4];
          out += hexd[c & 0xF];
        } else {
          out += (char)c;
        }
    }
  }
  out += "\"";
  return out;
}

}  // namespace arcjson

// ============================================================================
// arc_state.cpp — identity + cached config persistence. Pure C++ file logic.
// Atomic writes (tmp+rename), 0600 perms, corrupt-file safe, crash-safe.
// ============================================================================








namespace arcstate {

namespace {

void set_mode_0600(const char* path) {
  chmod(path, S_IRUSR | S_IWUSR);
}

// Write bytes to file + fsync. Returns false if any step fails.
bool write_all_bytes(const char* path, const std::string& content, int mode) {
  int fd = open(path, O_WRONLY | O_CREAT | O_TRUNC, mode);
  if (fd < 0) return false;
  size_t off = 0;
  const char* p = content.data();
  while (off < content.size()) {
    ssize_t w = write(fd, p + off, content.size() - off);
    if (w <= 0) {
      if (errno == EINTR) continue;
      close(fd);
      return false;
    }
    off += (size_t)w;
  }
  fsync(fd);
  close(fd);
  return true;
}

// Read entire file (binary safe). Returns false if missing/unreadable.
bool read_all_bytes(const char* path, std::string& out) {
  FILE* f = fopen(path, "rb");
  if (!f) return false;
  out.clear();
  char chunk[4096];
  size_t r;
  while ((r = fread(chunk, 1, sizeof(chunk), f)) > 0) out.append(chunk, r);
  bool ok = (ferror(f) == 0);
  fclose(f);
  return ok;
}

}  // namespace

bool load_state(const char* path, State& out) {
  out = State();
  std::string raw;
  if (!path || !read_all_bytes(path, raw)) return false;
  arcjson::JValue j;
  if (!arcjson::parse(raw.data(), raw.size(), j)) return false;
  if (j.t != arcjson::JValue::OBJ) return false;

  const arcjson::JValue* id = j.find("installation_id");
  // Identity must be 32 hex; corrupt identity => caller regenerates.
  if (id && id->t == arcjson::JValue::STR && id->s.size() == 32) out.installation_id = id->s;
  out.main_server_url = j.str("main_server_url");
  out.last_url        = j.str("last_url");
  out.last_lib        = j.str("last_lib");
  out.hook_enabled    = j.boolean("hook_enabled", false);
  return true;
}

bool save_state(const char* path, const State& st) {
  if (!path) return false;
  std::string tmpPath(path);
  tmpPath += ".tmp";

  std::string body = "{";
  body += "\"installation_id\":";   body += arcjson::escape(st.installation_id);
  if (!st.main_server_url.empty()) { body += ",\"main_server_url\":"; body += arcjson::escape(st.main_server_url); }
  if (!st.last_url.empty())        { body += ",\"last_url\":";       body += arcjson::escape(st.last_url); }
  if (!st.last_lib.empty())        { body += ",\"last_lib\":";       body += arcjson::escape(st.last_lib); }
  body += ",\"hook_enabled\":";
  body += (st.hook_enabled ? "true" : "false");
  body += "}";

  if (!write_all_bytes(tmpPath.c_str(), body, 0600)) return false;
  if (rename(tmpPath.c_str(), path) != 0) return false;
  set_mode_0600(path);
  return true;
}

bool generate_identity(State& st) {
  uint8_t id[16];
  if (!arc::random_bytes(id, sizeof(id))) return false;
  st.installation_id = arc::to_hex(id, sizeof(id));
  return true;
}

bool load_bootstrap(const char* path, bool allowHttpDev,
                    std::string& outMainServerUrl) {
  outMainServerUrl.clear();
  if (!path) return false;
  std::string raw;
  if (!read_all_bytes(path, raw) || raw.size() > 4096) return false;
  arcjson::JValue j;
  if (!arcjson::parse(raw.data(), raw.size(), j) || j.t != arcjson::JValue::OBJ) return false;

  std::string url = j.str("main_server_url");
  bool https = url.rfind("https://", 0) == 0;
  bool http = allowHttpDev && url.rfind("http://", 0) == 0;
  if (!https && !http) return false;      // never trust non-http(s) schemes
  if (url.size() >= 512) return false;    // sanity cap
  {
    // host sanity: at least one dot + minimum length
    size_t schemeLen = https ? 8 : 7;
    if (url.size() - schemeLen < 5 ||
        url.find('.', schemeLen) == std::string::npos) return false;
  }

  outMainServerUrl = url;
  return !outMainServerUrl.empty();
}

bool export_serial_file(const char* path, const std::string& installation_id) {
  if (!path || installation_id.size() != 32) return false;
  std::string content = "installation_id=" + installation_id + "\n";
  if (!write_all_bytes(path, content, 0644)) return false;
  chmod(path, S_IRUSR | S_IWUSR | S_IRGRP | S_IROTH);
  return true;
}

void set_hook(State& st, const std::string& url, const std::string& lib, bool enabled) {
  st.last_url = url;
  st.last_lib = lib;
  st.hook_enabled = enabled;
}

}  // namespace arcstate

// ============================================================================
// arc_registration.cpp — CRACK device client (simplified, panel-driven).
//
// Cycle (every 30 min):
//   1) identity: load/save arc_state.json; generate 32-hex UUID on first run
//   2) publish Download/serial.txt (MediaStore API>=29, legacy fallback)
//   3) main server URL: Download/arc_config.json "main_server_url" (https)
//      — overrides the built-in default
//   4) POST /api/v1/check { installation_id, package_name }
//      → { found, enabled, replace_url, lib_name }
//   5) sink(lib_name, replace_url, enabled) — hook engine picks it up
//
// HTTP via HttpURLConnection (byte-array only, Push/PopLocalFrame).
// Every failure path degrades gracefully; never crashes the process.
// ============================================================================















namespace arc {

namespace {

#define ARC_TAG "ArcRootRegistration"

const char* STATE_FILE_NAME  = "arc_state.json";
const char* BOOTSTRAP_FILE   = "/storage/emulated/0/Download/arc_config.json";
const char* SERIAL_PUBLIC_NAME = "serial.txt";

// Built-in fallback main server (override with Download/arc_config.json).
// XOR'd at call-site (xor.h: global initializer me XOR allowed nahi).
static std::string g_default_server;
static const char* EP_CHECK = "/api/v1/check";

const int CONTEXT_RETRY_SECS = 2;
const int CONTEXT_RETRY_MAX  = 15;
const int CONFIG_CYCLE_SECS  = 1800;   // 30 minutes
const int HTTP_TIMEOUT_MS    = 45000;

void ArcLog(const char* type, const char* msg) {
    __android_log_print(ANDROID_LOG_INFO, ARC_TAG, "[%s] %s", type, msg ? msg : "");
}

// --------------------------------------------------------------------------
// Globals
// --------------------------------------------------------------------------
std::atomic<bool> g_worker_started{false};
std::atomic<bool> g_stop_worker{false};
std::mutex g_sink_mutex;
arc::ConfigSinkFn g_hook_sink = nullptr;

JavaVM* g_vm = nullptr;
std::string g_files_dir;
std::string g_pkg;
std::string g_downloads_dir;

// --------------------------------------------------------------------------
// VM discovery (same pattern as main.cpp)
// --------------------------------------------------------------------------
JavaVM* find_created_vm() {
    typedef jint (*GetCreatedJavaVMs_t)(JavaVM**, jsize, jsize*);
    GetCreatedJavaVMs_t fn = nullptr;

    void* h = dlopen("libart.so", RTLD_NOW);
    if (h) fn = (GetCreatedJavaVMs_t)dlsym(h, "JNI_GetCreatedJavaVMs");
    if (!fn) fn = (GetCreatedJavaVMs_t)dlsym(RTLD_DEFAULT, "JNI_GetCreatedJavaVMs");
    if (!fn) return nullptr;

    JavaVM* vms[4] = {nullptr, nullptr, nullptr, nullptr};
    jsize n = 0;
    if (fn(vms, 4, &n) != JNI_OK || n <= 0) return nullptr;
    return vms[0];
}

bool ensure_vm() {
    if (g_vm) return true;
    g_vm = find_created_vm();
    return g_vm != nullptr;
}

void jni_clear(JNIEnv* env) {
    if (env && env->ExceptionCheck()) env->ExceptionClear();
}

std::string jstr_to_std(JNIEnv* env, jstring js) {
    if (!env || !js) return "";
    const jchar* raw = env->GetStringChars(js, nullptr);
    if (!raw) { jni_clear(env); return ""; }
    jsize len = env->GetStringLength(js);
    std::string out;
    out.reserve((size_t)len);
    for (jsize i = 0; i < len; ++i) {          // UTF-16 -> UTF-8 (BMP only)
        uint16_t c = raw[i];
        if (c < 0x80) out.push_back((char)c);
        else if (c < 0x800) {
            out.push_back((char)(0xC0 | (c >> 6)));
            out.push_back((char)(0x80 | (c & 0x3F)));
        } else {
            out.push_back((char)(0xE0 | (c >> 12)));
            out.push_back((char)(0x80 | ((c >> 6) & 0x3F)));
            out.push_back((char)(0x80 | (c & 0x3F)));
        }
    }
    env->ReleaseStringChars(js, raw);
    return out;
}

jstring std_to_jstr(JNIEnv* env, const std::string& s) {
    std::vector<jchar> chars(s.begin(), s.end());
    return env->NewString(chars.data(), (jsize)chars.size());
}

jclass find_class(JNIEnv* env, const char* name) {
    jclass c = env->FindClass(name);
    jni_clear(env);
    return c;
}

jmethodID mid(JNIEnv* env, jclass c, const char* name, const char* sig) {
    if (!c) return nullptr;
    jmethodID m = env->GetMethodID(c, name, sig);
    jni_clear(env);
    return m;
}

jmethodID mid_s(JNIEnv* env, jclass c, const char* name, const char* sig) {
    if (!c) return nullptr;
    jmethodID m = env->GetStaticMethodID(c, name, sig);
    jni_clear(env);
    return m;
}

// --------------------------------------------------------------------------
// Package name + app-private dir resolution
// --------------------------------------------------------------------------
bool valid_pkg(const std::string& p) {
    if (p.size() < 3 || p.size() > 128) return false;
    if (p[0] == '.' || p.find('/') != std::string::npos) return false;
    return p.find_first_not_of(
        "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_.") ==
           std::string::npos;
}

std::string read_pkg_from_cmdline() {
    FILE* f = fopen("/proc/self/cmdline", "rb");
    if (!f) return "";
    char buf[256];
    size_t r = fread(buf, 1, sizeof(buf) - 1, f);
    fclose(f);
    buf[r < sizeof(buf) ? r : sizeof(buf) - 1] = '\0';
    std::string pkg(buf);
    return valid_pkg(pkg) ? pkg : "";
}

std::string jni_context_files_dir() {
    if (!ensure_vm()) return "";
    JNIEnv* env = nullptr;
    bool attached = false;
    if (g_vm->GetEnv((void**)&env, JNI_VERSION_1_6) != JNI_OK || !env) {
        if (g_vm->AttachCurrentThread(&env, nullptr) != JNI_OK || !env) return "";
        attached = true;
    }
    std::string out;
    do {
        jclass at = find_class(env, "android/app/ActivityThread");
        jmethodID cur = mid_s(env, at, "currentApplication",
                              "()Landroid/app/Application;");
        if (!at || !cur) break;
        jobject app = env->CallStaticObjectMethod(at, cur);
        jni_clear(env);
        if (!app) break;

        jclass cls = env->GetObjectClass(app);
        jmethodID mPkg = mid(env, cls, "getPackageName", "()Ljava/lang/String;");
        if (mPkg) {
            jstring p = (jstring)env->CallObjectMethod(app, mPkg);
            jni_clear(env);
            if (p) { std::string s = jstr_to_std(env, p); if (valid_pkg(s)) g_pkg = s; }
        }
        jmethodID mFiles = mid(env, cls, "getFilesDir", "()Ljava/io/File;");
        if (mFiles) {
            jobject dir = env->CallObjectMethod(app, mFiles);
            jni_clear(env);
            if (dir) {
                jclass fcls = env->GetObjectClass(dir);
                jmethodID mPath = mid(env, fcls, "getAbsolutePath",
                                      "()Ljava/lang/String;");
                if (mPath) {
                    jstring ps = (jstring)env->CallObjectMethod(dir, mPath);
                    jni_clear(env);
                    if (ps) out = jstr_to_std(env, ps);
                }
            }
        }
        env->DeleteLocalRef(app);
    } while (0);

    if (attached) g_vm->DetachCurrentThread();
    return out;
}

void ensure_runtime_context() {
    if (!g_files_dir.empty() && !g_pkg.empty()) return;
    if (g_pkg.empty()) g_pkg = read_pkg_from_cmdline();
    if (g_files_dir.empty()) {
        std::string d = jni_context_files_dir();
        if (d.empty() && !g_pkg.empty()) {
            d = std::string("/data/user/0/") + g_pkg + "/files";
            struct stat st;
            if (stat(d.c_str(), &st) != 0 || !S_ISDIR(st.st_mode)) d.clear();
        }
        if (!d.empty()) g_files_dir = d;
    }
}

void resolve_downloads_dir() {
    if (!g_downloads_dir.empty()) return;
    g_downloads_dir = "/storage/emulated/0/Download";
    mkdir(g_downloads_dir.c_str(), 0755);
}

// --------------------------------------------------------------------------
// Public serial export: MediaStore Downloads (API>=29) + direct-file fallback
// --------------------------------------------------------------------------
static int sdk_int(JNIEnv* env) {
    jclass ver = find_class(env, "android/os/Build$VERSION");
    if (!ver) return 0;
    jfieldID f = env->GetStaticFieldID(ver, "SDK_INT", "I");
    jni_clear(env);
    int v = f ? env->GetStaticIntField(ver, f) : 0;
    jni_clear(env);
    return v;
}

static bool export_serial_jni_inner(JNIEnv* env, const std::string& installationId) {
    std::string payload = "installation_id=" + installationId + "\n";

    jclass at = find_class(env, "android/app/ActivityThread");
    jmethodID cur = mid_s(env, at, "currentApplication",
                          "()Landroid/app/Application;");
    if (!at || !cur) return false;
    jobject app = env->CallStaticObjectMethod(at, cur);
    jni_clear(env);
    if (!app) return false;
    jclass appCls = env->GetObjectClass(app);

    jclass cvCls = find_class(env, "android/content/ContentValues");
    jmethodID cvInit = mid_s(env, cvCls, "<init>", "()V");
    jmethodID cvPut = mid(env, cvCls, "put",
                          "(Ljava/lang/String;Ljava/lang/String;)V");
    if (!cvCls || !cvInit || !cvPut) return false;
    jobject cv = env->NewObject(cvCls, cvInit);
    if (!cv) return false;

    const char* keys[] = {"_display_name", "mime_type", "relative_path"};
    const char* vals[] = {"serial.txt", "text/plain", "Download/"};
    for (int i = 0; i < 3; ++i) {
        jstring k = std_to_jstr(env, keys[i]);
        jstring v = std_to_jstr(env, vals[i]);
        env->CallVoidMethod(cv, cvPut, k, v);
        jni_clear(env);
        env->DeleteLocalRef(k);
        env->DeleteLocalRef(v);
    }

    jmethodID mRes = mid(env, appCls, "getContentResolver",
                         "()Landroid/content/ContentResolver;");
    jobject resolver = mRes ? env->CallObjectMethod(app, mRes) : nullptr;
    jni_clear(env);
    if (!resolver) return false;

    jclass resCls = env->GetObjectClass(resolver);
    jclass dlCls = find_class(env, "android/provider/MediaStore$Downloads");
    jfieldID fUri = dlCls ? env->GetStaticFieldID(dlCls, "CONTENT_URI",
                                                  "Landroid/net/Uri;") : nullptr;
    jobject dUri = (dlCls && fUri) ? env->GetStaticObjectField(dlCls, fUri) : nullptr;
    jni_clear(env);
    jmethodID mInsert = mid(env, resCls, "insert",
                            "(Landroid/net/Uri;Landroid/content/ContentValues;)Landroid/net/Uri;");
    if (!dUri || !mInsert) return false;
    jobject outUri = env->CallObjectMethod(resolver, mInsert, dUri, cv);
    jni_clear(env);
    env->DeleteLocalRef(cv);
    if (!outUri) return false;

    jmethodID mOs = mid(env, resCls, "openOutputStream",
                        "(Landroid/net/Uri;Ljava/lang/String;)Ljava/io/OutputStream;");
    jobject os = nullptr;
    if (mOs) {
        jstring mode = std_to_jstr(env, "w");
        os = env->CallObjectMethod(resolver, mOs, outUri, mode);
        jni_clear(env);
        env->DeleteLocalRef(mode);
    }
    env->DeleteLocalRef(outUri);
    if (!os) return false;

    jbyteArray arr = env->NewByteArray((jsize)payload.size());
    if (!arr) return false;
    env->SetByteArrayRegion(arr, 0, (jsize)payload.size(),
                            (const jbyte*)payload.data());
    jclass osCls = env->GetObjectClass(os);
    jmethodID mWrite = mid(env, osCls, "write", "([B)V");
    bool ok = false;
    if (mWrite) {
        env->CallVoidMethod(os, mWrite, arr);
        jni_clear(env);
        jmethodID mFlush = mid(env, osCls, "flush", "()V");
        if (mFlush) { env->CallVoidMethod(os, mFlush); jni_clear(env); }
        jmethodID mClose = mid(env, osCls, "close", "()V");
        if (mClose) { env->CallVoidMethod(os, mClose); jni_clear(env); }
        ok = true;
    }
    return ok;
}

static bool export_serial_jni(JNIEnv* env, const std::string& installationId) {
    if (env->PushLocalFrame(64) != 0) return false;
    bool ok = export_serial_jni_inner(env, installationId);
    env->PopLocalFrame(nullptr);
    return ok;
}

bool publish_serial_public(JNIEnv* env, const std::string& installationId) {
    resolve_downloads_dir();
    if (sdk_int(env) >= 29 && export_serial_jni(env, installationId)) return true;
    std::string legacy = g_downloads_dir + "/";
    legacy += SERIAL_PUBLIC_NAME;
    return arcstate::export_serial_file(legacy.c_str(), installationId);
}

// --------------------------------------------------------------------------
// HTTP: HttpURLConnection. Call on an attached thread.
// --------------------------------------------------------------------------
struct HttpResult {
    bool ok = false;
    int status = 0;
    std::string body;
};

void read_stream(JNIEnv* env, jobject stream, std::string& out) {
    if (!stream) return;
    jclass inCls = env->GetObjectClass(stream);
    jmethodID mRead = mid(env, inCls, "read", "([B)I");
    if (!mRead) { env->DeleteLocalRef(stream); return; }
    jbyteArray buf = env->NewByteArray(8192);
    if (!buf) { env->DeleteLocalRef(stream); return; }
    jmethodID mClose = mid(env, inCls, "close", "()V");
    for (;;) {
        jint r = env->CallIntMethod(stream, mRead, buf);
        jni_clear(env);
        if (r <= 0) break;
        jbyte chunk[8192];
        env->GetByteArrayRegion(buf, 0, r, chunk);
        out.append(reinterpret_cast<const char*>(chunk), (size_t)r);
        if (out.size() > 1024 * 1024) break;   // sane cap
    }
    env->DeleteLocalRef(buf);
    if (mClose) { env->CallVoidMethod(stream, mClose); jni_clear(env); }
    env->DeleteLocalRef(stream);
}

HttpResult http_post(JNIEnv* env,
                     const std::string& url,
                     const std::string& jsonBody,
                     const std::vector<std::pair<std::string, std::string>>& headers) {
    HttpResult res;
    if (url.rfind("https://", 0) != 0 && url.rfind("http://", 0) != 0) return res;
    if (env->PushLocalFrame(128) != 0) return res;

    do {
        jclass urlCls = find_class(env, "java/net/URL");
        jmethodID urlInit = mid(env, urlCls, "<init>", "(Ljava/lang/String;)V");
        jmethodID mOpen = mid(env, urlCls, "openConnection",
                              "()Ljava/net/URLConnection;");
        if (!urlCls || !urlInit || !mOpen) break;

        jstring u = std_to_jstr(env, url);
        jobject jurl = env->NewObject(urlCls, urlInit, u);
        env->DeleteLocalRef(u);
        if (!jurl) break;
        jobject conn = env->CallObjectMethod(jurl, mOpen);
        jni_clear(env);
        if (!conn) break;

        jclass connCls = env->GetObjectClass(conn);
        jmethodID mReq = mid(env, connCls, "setRequestMethod", "(Ljava/lang/String;)V");
        jmethodID mProp = mid(env, connCls, "setRequestProperty",
                              "(Ljava/lang/String;Ljava/lang/String;)V");
        jmethodID mConn = mid(env, connCls, "setConnectTimeout", "(I)V");
        jmethodID mReadT = mid(env, connCls, "setReadTimeout", "(I)V");
        jmethodID mOut = mid(env, connCls, "setDoOutput", "(Z)V");
        jmethodID mCode = mid(env, connCls, "getResponseCode", "()I");
        jmethodID mStream = mid(env, connCls, "getInputStream",
                                "()Ljava/io/InputStream;");
        jmethodID mErr = mid(env, connCls, "getErrorStream",
                             "()Ljava/io/InputStream;");
        if (!mReq || !mProp || !mCode) break;

        env->CallVoidMethod(conn, mReq, std_to_jstr(env, "POST"));
        jni_clear(env);
        env->CallVoidMethod(conn, mConn, HTTP_TIMEOUT_MS);
        env->CallVoidMethod(conn, mReadT, HTTP_TIMEOUT_MS);
        env->CallVoidMethod(conn, mOut, (jboolean)true);
        jni_clear(env);

        env->CallVoidMethod(conn, mProp, std_to_jstr(env, "Content-Type"),
                            std_to_jstr(env, "application/json"));
        for (const auto& h : headers) {
            env->CallVoidMethod(conn, mProp, std_to_jstr(env, h.first),
                                std_to_jstr(env, h.second));
        }
        jni_clear(env);

        if (!jsonBody.empty()) {
            jmethodID mOs = mid(env, connCls, "getOutputStream",
                                "()Ljava/io/OutputStream;");
            jobject os = mOs ? env->CallObjectMethod(conn, mOs) : nullptr;
            jni_clear(env);
            if (!os) break;
            jbyteArray body = env->NewByteArray((jsize)jsonBody.size());
            if (!body) break;
            env->SetByteArrayRegion(body, 0, (jsize)jsonBody.size(),
                                    (const jbyte*)jsonBody.data());
            jclass osCls = env->GetObjectClass(os);
            jmethodID mWrite = mid(env, osCls, "write", "([B)V");
            jmethodID mClose = mid(env, osCls, "close", "()V");
            if (!mWrite) break;
            env->CallVoidMethod(os, mWrite, body);
            jni_clear(env);
            if (mClose) { env->CallVoidMethod(os, mClose); jni_clear(env); }
        }

        res.status = env->CallIntMethod(conn, mCode);
        jni_clear(env);
        if (res.status <= 0) break;
        res.ok = true;

        jobject s = (res.status >= 200 && res.status < 300)
                        ? env->CallObjectMethod(conn, mStream)
                        : env->CallObjectMethod(conn, mErr);
        jni_clear(env);
        read_stream(env, s, res.body);
    } while (0);

    env->PopLocalFrame(nullptr);
    return res;
}

std::string base_url_of(const std::string& link) {
    size_t b = link.find_first_not_of(" \t\r\n");
    size_t e = link.find_last_not_of(" \t\r\n");
    if (b == std::string::npos) return "";
    std::string s = link.substr(b, e - b + 1);
    while (!s.empty() && s.back() == '/') s.pop_back();
    return s;
}

// forward decl (used by sync_loop_tick below)
void push_sink(const std::string& url, const std::string& libName, bool enabled);

// --------------------------------------------------------------------------
// One sync cycle: identity + serial export + /api/v1/check + sink push
// --------------------------------------------------------------------------
void sync_loop_tick(JNIEnv* env) {
    ensure_runtime_context();
    resolve_downloads_dir();

    std::string stateFile = g_files_dir + "/" + STATE_FILE_NAME;
    arcstate::State st;
    arcstate::load_state(stateFile.c_str(), st);
    if (!st.has_identity()) {
        if (!arcstate::generate_identity(st)) return;   // no entropy: skip
    }
    arcstate::save_state(stateFile.c_str(), st);        // atomic 0600

    // Public serial export (idempotent; retried each cycle on failure)
    publish_serial_public(env, st.installation_id);

    // Main server URL: Download/arc_config.json wins; else state; else default
    std::string mainUrl;
    if (arcstate::load_bootstrap(BOOTSTRAP_FILE, /*allowHttpDev=*/false, mainUrl)) {
        st.main_server_url = mainUrl;
    } else if (!st.main_server_url.empty()) {
        mainUrl = st.main_server_url;
    } else {
        if (g_default_server.empty()) g_default_server = XOR("https://cracklib.imranfarhat255.workers.dev");
        mainUrl = g_default_server;
    }
    if (mainUrl.empty()) {
        ArcLog("SYNC", "no main_server_url (add Download/arc_config.json)");
        return;
    }

    const std::string& pkg = !g_pkg.empty() ? g_pkg : "com.unknown.app";
    std::string body = "{\"installation_id\":\"" + st.installation_id +
                       "\",\"package_name\":\"" + pkg + "\"}";

    HttpResult r = http_post(env, base_url_of(mainUrl) + EP_CHECK, body, {});
    if (!r.ok || r.status >= 500) {
        ArcLog("CHECK_FAIL", "status-less/error response");
        return;
    }

    arcjson::JValue j;
    if (!arcjson::parse(r.body.data(), r.body.size(), j)) {
        ArcLog("CHECK_FAIL", "unparseable response");
        return;
    }

    bool found = j.boolean("found", false);
    bool enabled = j.boolean("enabled", false);
    std::string url = j.str("replace_url");
    std::string lib = j.str("lib_name");

    if (!found || !enabled) {
        ArcLog("CHECK", found ? "device found; app missing/disabled" : "device not registered");
        if (st.hook_enabled || !st.last_url.empty()) {        // clear previous config
            arcstate::set_hook(st, "", "", false);
            arcstate::save_state(stateFile.c_str(), st);
            push_sink("", "", false);
        }
        return;
    }

    // server URL safety: https only, sane shape
    if (url.rfind("https://", 0) != 0 || url.find('/', 8) == std::string::npos) {
        ArcLog("CHECK_FAIL", "server returned a non-https replace_url");
        return;
    }

    bool changed = (st.last_url != url) || (st.last_lib != lib) || !st.hook_enabled;
    if (changed) {
        arcstate::set_hook(st, url, lib, true);
        arcstate::save_state(stateFile.c_str(), st);
        push_sink(url, lib, true);
        ArcLog("CHECK_APPLIED", (pkg + " -> " + url).c_str());
    }
}

void* worker_main(void*) {
    pthread_setname_np(pthread_self(), "arcroot-reg");

    for (int i = 0; i < CONTEXT_RETRY_MAX; ++i) {
        ensure_runtime_context();
        if (!g_files_dir.empty()) break;
        sleep(CONTEXT_RETRY_SECS);
    }
    if (g_files_dir.empty()) {
        ArcLog("SYSTEM", "no app context; sync worker disabled");
        g_worker_started.store(false);
        return nullptr;
    }
    if (!ensure_vm()) {
        ArcLog("SYSTEM", "no Java VM; sync worker disabled");
        g_worker_started.store(false);
        return nullptr;
    }
    JNIEnv* env = nullptr;
    bool attached = false;
    if (g_vm->GetEnv((void**)&env, JNI_VERSION_1_6) != JNI_OK || !env) {
        if (g_vm->AttachCurrentThread(&env, nullptr) != JNI_OK) {
            g_worker_started.store(false);
            return nullptr;
        }
        attached = true;
    }

    ArcLog("SYSTEM", "registration worker started");
    while (!g_stop_worker.load()) {
        sync_loop_tick(env);
        for (int s = 0; s < CONFIG_CYCLE_SECS && !g_stop_worker.load(); ++s) sleep(1);
    }
    if (attached) g_vm->DetachCurrentThread();
    return nullptr;
}

void push_sink(const std::string& url, const std::string& libName, bool enabled) {
    std::lock_guard<std::mutex> lk(g_sink_mutex);
    if (!g_hook_sink) return;
    g_hook_sink(url, libName, enabled);
}

}  // anonymous namespace

// --------------------------------------------------------------------------
// Public API
// --------------------------------------------------------------------------
void ArcSetConfigSink(ConfigSinkFn sink) {
    std::lock_guard<std::mutex> lk(g_sink_mutex);
    g_hook_sink = sink;   // default g_default_server upar file-scope me set hai
}

void ArcStartWorker() {
    bool expected = false;
    if (!g_worker_started.compare_exchange_strong(expected, true)) return;
    g_stop_worker.store(false);
    pthread_t th;
    pthread_attr_t attr;
    pthread_attr_init(&attr);
    pthread_attr_setdetachstate(&attr, PTHREAD_CREATE_DETACHED);
    if (pthread_create(&th, &attr, worker_main, nullptr) != 0) {
        g_worker_started.store(false);
        return;
    }
    pthread_attr_destroy(&attr);
}

}  // namespace arc
