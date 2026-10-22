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

// ---------------------------------------------------------------------------
// arcsec — encrypted .so <-> panel transport (AES-256-GCM AEAD + HKDF-SHA256).
namespace arcsec {
//
//   masterSecret (shared const, rotate together with worker):
//       ARCSEC-KEY-2026-11|9f3b1d7a6c2a4e8f9b1f8d4e2a6c5b7d|Wq8Tz4KmR
//   key = HKDF-SHA256(master, salt="arcsec/v1/<ctx>|<installation_id>", info=<12B nonce>, 32B)
//   envelope (b64url): 0x01 | nonce(12) | ct | tag(16)
//  AAD: installation_id bytes -> id substitution impossible.
//   inner req  JSON: {"installation_id","package_name","code"?,"ts","rnd"}
//   inner resp JSON: {"found","enabled","replace_url","lib_name","ts","rnd"}
// Replay: dstaints worker-side ts freshness + rnd echo; native re-verifies.
// ---------------------------------------------------------------------------
// master: .so me plaintext NAHI (xor.h compile-time obfuscated, strings se nahi milega)
const std::string& arcsec_master() {
    static const std::string m(
        XOR("ARCSEC-KEY-2026-11|9f3b1d7a6c2a4e8f9b1f8d4e2a6c5b7d|Wq8Tz4KmR"));
    return m;
}

const uint8_t ARCSEC_SBOX[256] = {
  0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
  0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
  0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
  0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
  0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
  0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
  0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
  0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
  0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
  0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
  0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
  0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
  0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
  0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
  0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
  0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16};

void arcsec_sub_bytes(uint8_t s[16]) {
  for (int i = 0; i < 16; ++i) s[i] = ARCSEC_SBOX[s[i]];
}
void arcsec_shift_rows(uint8_t s[16]) {
  uint8_t t;
  t = s[1];  s[1] = s[5];  s[5] = s[9];   s[9] = s[13]; s[13] = t;
  t = s[2];  s[2] = s[10]; s[10] = t;
  t = s[6];  s[6] = s[14]; s[14] = t;
  t = s[3];  s[3] = s[15]; s[15] = s[11]; s[11] = s[7]; s[7] = t;
}
uint8_t arcsec_xtime(uint8_t x) {
  return (uint8_t)((x << 1) ^ ((x >> 7) * 0x1b));
}
void arcsec_mix_columns(uint8_t s[16]) {
  for (int c = 0; c < 4; ++c) {
    uint8_t* p = s + 4 * c;
    uint8_t a0 = p[0], a1 = p[1], a2 = p[2], a3 = p[3];
    uint8_t x01 = arcsec_xtime(a0), x02 = arcsec_xtime(a1);
    uint8_t x03 = arcsec_xtime(a2), x04 = arcsec_xtime(a3);
    p[0] = (uint8_t)(x01 ^ (a1 ^ x02) ^ a2 ^ a3);
    p[1] = (uint8_t)(a0 ^ x02 ^ (a2 ^ x03) ^ a3);
    p[2] = (uint8_t)(a0 ^ a1 ^ x03 ^ (a3 ^ x04));
    p[3] = (uint8_t)((a0 ^ x01) ^ a1 ^ a2 ^ x04);
  }
}
void arcsec_add_round_key(uint8_t s[16], const uint8_t* rk) {
  for (int i = 0; i < 16; ++i) s[i] ^= rk[i];
}
void arcsec_expand_key(const uint8_t key[32], uint8_t rk[240]) {
  static const uint8_t RCON[10] = {0x01,0x02,0x04,0x08,0x10,0x20,0x40,0x80,0x1b,0x36};
  memcpy(rk, key, 32);
  for (int i = 32; i < 240; i += 4) {
    uint8_t t[4] = { rk[i - 4], rk[i - 3], rk[i - 2], rk[i - 1] };
    if (i % 32 == 0) {                     // SubWord(RotWord) ^ Rcon
      uint8_t f = t[0];
      t[0] = ARCSEC_SBOX[t[1]];
      t[1] = ARCSEC_SBOX[t[2]];
      t[2] = ARCSEC_SBOX[t[3]];
      t[3] = ARCSEC_SBOX[f];
      t[0] ^= RCON[(i / 32) - 1];
    } else if (i % 32 == 16) {             // AES-256 extra SubWord
      for (int k = 0; k < 4; ++k) t[k] = ARCSEC_SBOX[t[k]];
    }
    rk[i]     = (uint8_t)(rk[i - 32] ^ t[0]);
    rk[i + 1] = (uint8_t)(rk[i - 31] ^ t[1]);
    rk[i + 2] = (uint8_t)(rk[i - 30] ^ t[2]);
    rk[i + 3] = (uint8_t)(rk[i - 29] ^ t[3]);
  }
}
void arcsec_ecb_block(const uint8_t rk[240], const uint8_t in[16], uint8_t out[16]) {
  uint8_t s[16];
  memcpy(s, in, 16);
  arcsec_add_round_key(s, rk);
  for (int r = 1; r < 14; ++r) {
    arcsec_sub_bytes(s);
    arcsec_shift_rows(s);
    arcsec_mix_columns(s);
    arcsec_add_round_key(s, rk + 16 * r);
  }
  arcsec_sub_bytes(s);
  arcsec_shift_rows(s);
  arcsec_add_round_key(s, rk + 224);
  memcpy(out, s, 16);
}
// ---- GHASH (bit method; small payloads, correctness-first) --------------
void arcsec_gf128_mul(const uint8_t a[16], const uint8_t b[16], uint8_t out[16]) {
  uint8_t X[16] = {0};
  uint8_t V[16];
  memcpy(V, b, 16);
  for (int i = 0; i < 128; ++i) {
    if ((a[i >> 3] >> (7 - (i & 7))) & 1) {
      for (int j = 0; j < 16; ++j) X[j] ^= V[j];
    }
    // fall-out bit = string ka AKHRI bit (V[15] bit0); shift usko bahar phenkta
    uint8_t lsb = (uint8_t)(V[15] & 1);
    for (int j = 15; j > 0; --j) V[j] = (uint8_t)((V[j] >> 1) | ((V[j - 1] & 1) << 7));
    V[0] >>= 1;
    if (lsb) V[0] ^= 0xe1;   // GCM poly R = 0xe1..0 — top byte par
  }
  memcpy(out, X, 16);
}
void arcsec_ghash(const uint8_t H[16],
                  const uint8_t* aad, size_t alen,
                  const uint8_t* ct, size_t clen,
                  uint8_t out[16]) {
  uint8_t Y[16] = {0};
  uint8_t blk[16];
  size_t i = 0;
  while (i < alen) {
    size_t n = (alen - i) > 16 ? 16 : (alen - i);
    memcpy(blk, aad + i, n);
    for (size_t k = n; k < 16; ++k) blk[k] = 0;
    for (int k = 0; k < 16; ++k) Y[k] ^= blk[k];
    arcsec_gf128_mul(Y, H, Y);
    i += n;
  }
  i = 0;
  while (i < clen) {
    size_t n = (clen - i) > 16 ? 16 : (clen - i);
    memcpy(blk, ct + i, n);
    for (size_t k = n; k < 16; ++k) blk[k] = 0;
    for (int k = 0; k < 16; ++k) Y[k] ^= blk[k];
    arcsec_gf128_mul(Y, H, Y);
    i += n;
  }
  uint64_t la = (uint64_t)alen * 8, lc = (uint64_t)clen * 8;
  for (int b = 0; b < 8; ++b) blk[b]     = (uint8_t)(la >> (56 - 8 * b));
  for (int b = 0; b < 8; ++b) blk[8 + b] = (uint8_t)(lc >> (56 - 8 * b));
  for (int k = 0; k < 16; ++k) Y[k] ^= blk[k];
  arcsec_gf128_mul(Y, H, Y);
  memcpy(out, Y, 16);
}
void arcsec_inc32(uint8_t b[16]) {
  for (int i = 15; i >= 12; --i) {
    if (++b[i]) break;
  }
}
// ct+tag must be preallocated: ctOut(len=plen), tag[16]
void arcsec_aead_encrypt(const uint8_t key[32], const uint8_t nonce[12],
                         const uint8_t* aad, size_t alen,
                         const uint8_t* plain, size_t plen,
                         uint8_t* ctOut, uint8_t tag[16]) {
  uint8_t rk[240];
  arcsec_expand_key(key, rk);
  uint8_t H[16] = {0};
  arcsec_ecb_block(rk, H, H);
  uint8_t J0[16];
  memcpy(J0, nonce, 12);
  J0[12] = 0; J0[13] = 0; J0[14] = 0; J0[15] = 1;
  uint8_t EJ0[16];
  arcsec_ecb_block(rk, J0, EJ0);
  // CTR for data starts at inc32(J0)
  uint8_t CTR[16];
  memcpy(CTR, J0, 16);
  for (size_t off = 0; off < plen; off += 16) {
    arcsec_inc32(CTR);
    uint8_t ks[16];
    arcsec_ecb_block(rk, CTR, ks);
    size_t n = (plen - off) > 16 ? 16 : (plen - off);
    for (size_t k = 0; k < n; ++k) ctOut[off + k] = (uint8_t)(plain[off + k] ^ ks[k]);
  }
  arcsec_ghash(H, aad, alen, ctOut, plen, tag);
  for (int i = 0; i < 16; ++i) tag[i] ^= EJ0[i];
}
// returns false on tamper/decrypt failure
bool arcsec_aead_decrypt(const uint8_t key[32], const uint8_t nonce[12],
                         const uint8_t* aad, size_t alen,
                         const uint8_t* ct, size_t clen,
                         uint8_t* plainOut, const uint8_t tagIn[16]) {
  uint8_t rk[240];
  arcsec_expand_key(key, rk);
  uint8_t H[16] = {0};
  arcsec_ecb_block(rk, H, H);
  uint8_t J0[16];
  memcpy(J0, nonce, 12);
  J0[12] = 0; J0[13] = 0; J0[14] = 0; J0[15] = 1;
  uint8_t EJ0[16];
  arcsec_ecb_block(rk, J0, EJ0);
  uint8_t myTag[16];
  arcsec_ghash(H, aad, alen, ct, clen, myTag);
  for (int i = 0; i < 16; ++i) myTag[i] ^= EJ0[i];
  if (!arc::const_time_eq(std::string((const char*)myTag, 16),
                          std::string((const char*)tagIn, 16))) return false;
  uint8_t CTR[16];
  memcpy(CTR, J0, 16);
  for (size_t off = 0; off < clen; off += 16) {
    arcsec_inc32(CTR);
    uint8_t ks[16];
    arcsec_ecb_block(rk, CTR, ks);
    size_t n = (clen - off) > 16 ? 16 : (clen - off);
    for (size_t k = 0; k < n; ++k) plainOut[off + k] = (uint8_t)(ct[off + k] ^ ks[k]);
  }
  return true;
}
// ---- HKDF-SHA256 (extract+1-block expand) ------------------------------
void arcsec_hkdf(const std::string& master, const char* ctx,
                 const std::string& idHex, const uint8_t nonce[12],
                 uint8_t out[32]) {
  // RFC 5869: PRK = HMAC(salt, IKM); expand: T1 = HMAC(PRK, info || 0x01)
  std::string salt = std::string(XOR("arcsec/v1/")) + ctx + "|" + idHex;
  uint8_t prk[32];
  const std::string& mk = arcsec_master();
  arc::hmac_sha256((const uint8_t*)salt.data(), salt.size(),
                   (const uint8_t*)mk.data(), mk.size(), prk);
  std::string info((const char*)nonce, 12);
  info.push_back((char)0x01);
  arc::hmac_sha256(prk, 32, (const uint8_t*)info.data(), info.size(), out);
}
// ---- b64url (no padding) ------------------------------------------------
const char* ARCSEC_B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
std::string arcsec_b64url_enc(const std::string& raw) {
  std::string out;
  size_t i = 0;
  for (; i + 2 < raw.size(); i += 3) {
    uint32_t v = ((uint8_t)raw[i] << 16) | ((uint8_t)raw[i + 1] << 8) | (uint8_t)raw[i + 2];
    out.push_back(ARCSEC_B64[(v >> 18) & 63]);
    out.push_back(ARCSEC_B64[(v >> 12) & 63]);
    out.push_back(ARCSEC_B64[(v >> 6) & 63]);
    out.push_back(ARCSEC_B64[v & 63]);
  }
  if (i + 1 == raw.size()) {
    uint32_t v = (uint8_t)raw[i] << 16;
    out.push_back(ARCSEC_B64[(v >> 18) & 63]);
    out.push_back(ARCSEC_B64[(v >> 12) & 63]);
  } else if (i + 2 == raw.size()) {
    uint32_t v = ((uint8_t)raw[i] << 16) | ((uint8_t)raw[i + 1] << 8);
    out.push_back(ARCSEC_B64[(v >> 18) & 63]);
    out.push_back(ARCSEC_B64[(v >> 12) & 63]);
    out.push_back(ARCSEC_B64[(v >> 6) & 63]);
  }
  return out;
}
static int arcsec_b64val(char c) {
  const char* p = strchr(ARCSEC_B64, c);
  if (!p || c == 0) return -1;
  return (int)(p - ARCSEC_B64);
}
bool arcsec_b64url_dec(const std::string& s, std::string& out) {
  if (s.find('=') != std::string::npos) return false;   // canonical no-pad only
  out.clear();
  uint32_t acc = 0;
  int bits = 0;
  for (size_t i = 0; i < s.size(); ++i) {
    int v = arcsec_b64val(s[i]);
    if (v < 0) return false;
    acc = (acc << 6) | (uint32_t)v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push_back((char)((acc >> bits) & 0xff));
    }
  }
  if (bits >= 6) return false;                          // leftover must be < 6 bits
  return true;
}

// ---- envelope seal/open ------------------------------------------------
bool seal_msg(const char* ctx, const std::string& id32,
              const uint8_t nonce[12], const std::string& plain,
              std::string& outB64) {
  if (id32.size() != 32) return false;
  uint8_t key[32];
  arcsec_hkdf(id32, ctx, id32, nonce, key);
  std::string ct(plain.size(), '\0');
  uint8_t tag[16];
  arcsec_aead_encrypt(key, nonce,
                      (const uint8_t*)id32.data(), id32.size(),
                      (const uint8_t*)plain.data(), plain.size(),
                      (uint8_t*)&ct[0], tag);
  std::string env;
  env.push_back((char)0x01);
  env.append((const char*)nonce, 12);
  env.append(ct);
  env.append((const char*)tag, 16);
  outB64 = arcsec_b64url_enc(env);
  return true;
}
bool open_msg(const char* ctx, const std::string& id32,
              const std::string& envB64, std::string& outPlain) {
  if (id32.size() != 32) return false;
  std::string env;
  if (!arcsec_b64url_dec(envB64, env) || env.size() < 29 || (unsigned char)env[0] != 0x01) return false;
  const uint8_t* nonce = (const uint8_t*)env.data() + 1;
  const uint8_t* ct = (const uint8_t*)env.data() + 13;
  size_t clen = env.size() - 13 - 16;                   // last 16 = tag
  if (clen <= 0) return false;
  const uint8_t* tag = (const uint8_t*)env.data() + 13 + clen;
  uint8_t key[32];
  arcsec_hkdf(id32, ctx, id32, nonce, key);
  outPlain.assign(clen, '\0');
  return arcsec_aead_decrypt(key, nonce,
                             (const uint8_t*)id32.data(), id32.size(),
                             ct, clen,
                             (uint8_t*)&outPlain[0], tag);
}
}  // namespace arcsec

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
  out.bind_code       = j.str("code");
  if (out.bind_code.empty()) out.bind_code = j.str("app_code");   // purani state files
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
  if (!st.bind_code.empty())       { body += ",\"code\":";          body += arcjson::escape(st.bind_code); }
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

// ---- HWID identity: device ka FIXED id (uninstall/reinstall par wahi) ------
// primary: ANDROID_ID (Settings.Secure) — app signing key + device se juda
//          (reinstall par same hota hai)
// fallback: Build.FINGERPRINT + "|" + Build.MODEL
// sha256("arcroot/src|" + source) ke pehle 16 bytes -> 32 hex

bool load_bootstrap(const char* path, bool allowHttpDev,
                    std::string& outMainServerUrl, std::string* outAppCode) {
  outMainServerUrl.clear();
  if (outAppCode) outAppCode->clear();
  if (!path) return false;
  std::string raw;
  if (!read_all_bytes(path, raw) || raw.size() > 4096) return false;

  size_t ws = 0;
  while (ws < raw.size() && (raw[ws] == ' ' || raw[ws] == '\t' || raw[ws] == '\r' || raw[ws] == '\n')) ++ws;
  if (ws >= raw.size()) return false;

  // hack.txt = sirf unique code (ek line plain text). JSON bhi chalega (legacy).
  if (raw[ws] != '{') {
    if (!outAppCode) return false;
    std::string clean;
    for (size_t i = ws; i < raw.size() && clean.size() < 16; ++i) {
      char ch = raw[i];
      if (ch == '\n' || ch == '\r') break;
      if (ch >= 'A' && ch <= 'Z') clean.push_back((char)(ch - 'A' + 'a'));
      else if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) clean.push_back(ch);
    }
    *outAppCode = clean;
    return !clean.empty();          // URL nahi — caller state/default use karega
  }

  arcjson::JValue j;
  if (!arcjson::parse(raw.data(), raw.size(), j) || j.t != arcjson::JValue::OBJ) return false;

  if (outAppCode) {
    // owner code: trim + lowercase + [a-z0-9] filter (server-side validate karega)
    std::string code = j.str("code");
    if (code.empty()) code = j.str("app_code");   // legacy key
    std::string clean;
    for (char ch : code) {
      if (ch >= 'A' && ch <= 'Z') clean.push_back((char)(ch - 'A' + 'a'));
      else if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) clean.push_back(ch);
    }
    if (clean.size() > 16) clean.resize(16);
    *outAppCode = clean;
  }

  std::string url = j.str("main_server_url");
  bool https = url.rfind("https://", 0) == 0;
  bool http = allowHttpDev && url.rfind("http://", 0) == 0;
  if (!https && !http) {
    // URL nahi diya (code-only JSON) -> code hi kaafi hai, caller default URL lega
    return outAppCode && !outAppCode->empty();
  }
  if (url.size() >= 512) return false;    // sanity cap
  {
    // host sanity: at least one dot + minimum length
    size_t schemeLen = https ? 8 : 7;
    if (url.size() - schemeLen < 5 ||
        url.find('.', schemeLen) == std::string::npos) return false;
  }

  outMainServerUrl = url;
  return true;
}

int load_logs_flag(const char* path) {
  if (!path) return -1;
  std::string raw;
  if (!read_all_bytes(path, raw) || raw.size() > 4096) return -1;
  size_t pos = 0;
  while (pos <= raw.size()) {
    size_t nl = raw.find('\n', pos);
    std::string line = raw.substr(pos, nl == std::string::npos ? std::string::npos : nl - pos);
    size_t a = 0, b = line.size();
    while (a < b && (line[a]==' '||line[a]=='\t'||line[a]=='\r')) ++a;
    while (b > a && (line[b-1]==' '||line[b-1]=='\t'||line[b-1]=='\r')) --b;
    std::string t;
    for (size_t i=a;i<b;++i){char ch=line[i]; if(ch>='A'&&ch<='Z')t.push_back((char)(ch-'A'+'a')); else t.push_back(ch);}
    if (t == "logs=1" || t == "logs=true" || t == "logs=on") return 1;
    if (t == "logs=0" || t == "logs=false" || t == "logs=off") return 0;
    if (nl == std::string::npos) break;
    pos = nl + 1;
  }
  return -1;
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
const char* BOOTSTRAP_FILE   = "/storage/emulated/0/Download/hack.txt";
const char* BOOTSTRAP_FILE2  = "/storage/emulated/0/Download/arc_config.json";  // legacy — fallback HATA DIYA (sirf warning)
const char* SERIAL_PUBLIC_NAME = "serial.txt";

// Built-in fallback main server (override with Download/hack.txt).
// XOR'd at call-site (xor.h: global initializer me XOR allowed nahi).
static std::string g_default_server;
static const char* EP_CHECK = "/api/v1/check";

const int CONTEXT_RETRY_SECS = 2;
const int CONTEXT_RETRY_MAX  = 15;
const int CONFIG_CYCLE_SECS  = 1800;   // 30 minutes
const int HTTP_TIMEOUT_MS    = 45000;

}  // namespace

// ----------------------------------------------------------------------------
// ArcLog — logcat + Download/logs.txt bridge (main.cpp WriteLog register karta)
// ----------------------------------------------------------------------------
static ArcLogFn g_file_log_fn = nullptr;
static JavaVM* g_seed_vm = nullptr;

void ArcSetLogFn(ArcLogFn fn) {
    g_file_log_fn = fn;
}

void ArcSetJvm(JavaVM* vm) {
    if (vm) g_seed_vm = vm;   // direct seed (VM dhoondna jewellery bhi chalta rahega)
}

namespace {

static void ArcLog(const char* type, const char* msg) {
    __android_log_print(ANDROID_LOG_INFO, ARC_TAG, "[%s] %s", type, msg ? msg : "");
    if (g_file_log_fn) g_file_log_fn(type, msg);   // Download/logs.txt bhi
}

// --------------------------------------------------------------------------
// Globals
// --------------------------------------------------------------------------
std::atomic<bool> g_worker_started{false};
std::atomic<bool> g_stop_worker{false};
std::atomic<bool> g_device_bound{false};   // bind ke baad hi lambi (30min) cycle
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
    if (g_seed_vm) { g_vm = g_seed_vm; return true; }   // JNI_OnLoad seed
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

// HWID sources -------------------------------------------------------------
// ANDROID_ID (Settings.Secure) — 16 hex, reinstall par same (signing-key jud)
std::string hwid_android_id(JNIEnv* env) {
    if (env->PushLocalFrame(32) != 0) return "";
    std::string out;
    do {
        jclass at = find_class(env, "android/app/ActivityThread");
        jmethodID cur = mid_s(env, at, "currentApplication", "()Landroid/app/Application;");
        if (!at || !cur) break;
        jobject app = env->CallStaticObjectMethod(at, cur);
        jni_clear(env);
        if (!app) break;
        jclass appCls = env->GetObjectClass(app);
        jmethodID mRes = mid(env, appCls, "getContentResolver",
                             "()Landroid/content/ContentResolver;");
        jobject resolver = mRes ? env->CallObjectMethod(app, mRes) : nullptr;
        jni_clear(env);
        if (!resolver) break;
        jclass sec = find_class(env, "android/provider/Settings$Secure");
        jfieldID fId = sec ? env->GetStaticFieldID(sec, "ANDROID_ID", "Ljava/lang/String;") : nullptr;
        jobject key = (sec && fId) ? env->GetStaticObjectField(sec, fId) : nullptr;
        jni_clear(env);
        if (!key) break;
        jmethodID gS = mid_s(env, sec, "getString",
            "(Landroid/content/ContentResolver;Ljava/lang/String;)Ljava/lang/String;");
        jobject res = gS ? env->CallStaticObjectMethod(sec, gS, resolver, key) : nullptr;
        jni_clear(env);
        if (!res) break;
        const char* utf = env->GetStringUTFChars((jstring)res, nullptr);
        if (utf) {
            out = utf;
            env->ReleaseStringUTFChars((jstring)res, utf);
        }
    } while (0);
    env->PopLocalFrame(nullptr);
    // sanitize: sirf hex, max 64 chars; empty/"null" => empty
    std::string clean;
    for (char c : out) {
        if ((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')) {
            if (c >= 'A' && c <= 'F') c += 32;
            clean.push_back(c);
        }
    }
    if (clean.size() < 4 || clean == "null") return "";
    return clean;
}

// Build.FINGERPRINT + MODEL — fallback (OTA par chhut sakta hai, reinstall ok)
std::string hwid_fingerprint(JNIEnv* env) {
    if (env->PushLocalFrame(16) != 0) return "";
    std::string out;
    do {
        jclass bc = find_class(env, "android/os/Build");
        if (!bc) break;
        jfieldID fp = env->GetStaticFieldID(bc, "FINGERPRINT", "Ljava/lang/String;");
        jfieldID md = env->GetStaticFieldID(bc, "MODEL", "Ljava/lang/String;");
        jobject f = fp ? env->GetStaticObjectField(bc, fp) : nullptr;
        jobject m = md ? env->GetStaticObjectField(bc, md) : nullptr;
        jni_clear(env);
        jobject parts[2] = {f, m};
        for (int i = 0; i < 2; ++i) {
            if (!parts[i]) continue;
            const char* s = env->GetStringUTFChars((jstring)parts[i], nullptr);
            if (s) { out += s; out += (i == 0 ? "|" : ""); env->ReleaseStringUTFChars((jstring)parts[i], s); }
        }
    } while (0);
    env->PopLocalFrame(nullptr);
    return out;
}

// sha256("arcroot/<src>|" + valorant) ke pehle 16 bytes -> 32 hex
static bool hwid_identity(JNIEnv* env, arcstate::State& st) {
    std::string src = hwid_android_id(env);
    if (!src.empty()) {
        src = XOR("arcroot/android/") + src;
    } else {
        std::string fp = hwid_fingerprint(env);
        if (fp.empty()) return false;
        src = XOR("arcroot/build/") + fp;
    }
    uint8_t d[32];
    arc::sha256((const uint8_t*)src.data(), src.size(), d);
    st.installation_id = arc::to_hex(d, 16);   // 32 hex
    return st.has_identity();
}

// --------------------------------------------------------------------------
// Lib-OFF toast — bina kisi Java ke (JNI se hi). Jab professor user OFF kare
// ya Server OFF ho: sync cycle me ekdum saaf "lib is OFF" toast dikhata hai.
// Throttle: 300s ek baar (sync cycle me spam nahi).
// --------------------------------------------------------------------------
void arc_show_toast_off(JNIEnv* env) {
    static std::atomic<int64_t> g_last_toast{0};
    int64_t now = (int64_t)time(nullptr);
    int64_t prev = g_last_toast.load();
    if (now - prev < 300) return;
    if (!g_last_toast.compare_exchange_strong(prev, now)) return;
    if (!env) return;
    do {
        jclass at = find_class(env, XOR("android/app/ActivityThread"));
        jmethodID cur = mid_s(env, at, XOR("currentApplication"),
                              XOR("()Landroid/app/Application;"));
        if (!at || !cur) break;
        jobject app = env->CallStaticObjectMethod(at, cur);
        jni_clear(env);
        env->DeleteLocalRef(at);
        if (!app) break;
        jstring msg = std_to_jstr(env, XOR("lib is OFF"));
        if (!msg) break;
        jclass tcls = find_class(env, XOR("android/widget/Toast"));
        jmethodID mk = mid_s(env, tcls, XOR("makeText"),
                             XOR("(Landroid/content/Context;Ljava/lang/CharSequence;I)"
                                 "Landroid/widget/Toast;"));
        jobject t = nullptr;
        if (tcls && mk) {
            t = env->CallStaticObjectMethod(tcls, mk, app, msg, (jint)0);  // LENGTH_SHORT
            jni_clear(env);
            jmethodID showM = mid(env, tcls, XOR("show"), XOR("()V"));
            if (t && showM) { env->CallVoidMethod(t, showM); jni_clear(env); }
        }
        if (t) env->DeleteLocalRef(t);
        if (tcls) env->DeleteLocalRef(tcls);
        env->DeleteLocalRef(msg);
        env->DeleteLocalRef(app);
        return;
    } while (0);
    ArcLog("TOAST", "lib is OFF");   // JNI fail fallback (log-only)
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

static bool create_file_jni_inner(JNIEnv* env, const char* displayName, const std::string& payload) {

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
    const char* vals[] = {displayName, "text/plain", "Download/"};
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

static bool create_file_jni(JNIEnv* env, const char* displayName, const std::string& payload) {
    if (!env || env->PushLocalFrame(64) != 0) return false;
    bool ok = create_file_jni_inner(env, displayName, payload);
    env->PopLocalFrame(nullptr);
    return ok;
}

// hack.txt Download me hai? (MediaStore query — naam exact)
static bool hack_public_exists(JNIEnv* env) {
    resolve_downloads_dir();
    if (sdk_int(env) < 29) {
        std::string legacy = g_downloads_dir + "/hack.txt";
        struct stat sb;
        return stat(legacy.c_str(), &sb) == 0;
    }
    if (!env || env->PushLocalFrame(64) != 0) return false;
    bool exists = false;
    do {
        jclass at = find_class(env, "android/app/ActivityThread");
        jmethodID cur = mid_s(env, at, "currentApplication",
                              "()Landroid/app/Application;");
        if (!at || !cur) break;
        jobject app = env->CallStaticObjectMethod(at, cur);
        jni_clear(env);
        if (!app) break;
        jclass appCls = env->GetObjectClass(app);
        jmethodID mRes = mid(env, appCls, "getContentResolver",
                             "()Landroid/content/ContentResolver;");
        jobject resolver = mRes ? env->CallObjectMethod(app, mRes) : nullptr;
        jni_clear(env);
        if (!resolver) break;
        jclass resCls = env->GetObjectClass(resolver);
        jclass dlCls = find_class(env, "android/provider/MediaStore$Downloads");
        jfieldID fUri = dlCls ? env->GetStaticFieldID(dlCls, "CONTENT_URI",
                                                      "Landroid/net/Uri;") : nullptr;
        jobject dUri = (dlCls && fUri) ? env->GetStaticObjectField(dlCls, fUri) : nullptr;
        jni_clear(env);
        if (!dUri) break;

        jclass strCls = env->FindClass("java/lang/String");
        if (!strCls) break;
        jobjectArray proj = env->NewObjectArray(1, strCls, env->NewStringUTF("_id"));
        bool r = (sdk_int(env) >= 30) && !g_pkg.empty();
        const char* selCh = r
            ? "_display_name = ? AND relative_path = ? AND owner_package_name = ?"
            : "_display_name = ? AND relative_path = ?";
        jstring selS = env->NewStringUTF(selCh);
        jobjectArray args = env->NewObjectArray(r ? 3 : 2, strCls, nullptr);
        if (!proj || !selS || !args) break;
        env->SetObjectArrayElement(args, 0, env->NewStringUTF("hack.txt"));
        env->SetObjectArrayElement(args, 1, env->NewStringUTF("Download/"));
        if (r) {
            jstring p = std_to_jstr(env, g_pkg);
            env->SetObjectArrayElement(args, 2, p);
            env->DeleteLocalRef(p);
        }
        jmethodID mQ = mid(env, resCls, "query",
            "(Landroid/net/Uri;[Ljava/lang/String;Ljava/lang/String;[Ljava/lang/String;Ljava/lang/String;)Landroid/database/Cursor;");
        jobject curs = mQ ? env->CallObjectMethod(resolver, mQ, dUri, proj, selS, args, nullptr)
                          : nullptr;
        jni_clear(env);
        if (!curs) break;
        jclass curCls = env->GetObjectClass(curs);
        jmethodID mF = mid(env, curCls, "moveToFirst", "()Z");
        jboolean mv = mF ? env->CallBooleanMethod(curs, mF) : JNI_FALSE;
        jni_clear(env);
        exists = (mv == JNI_TRUE);
        jmethodID mC = mid(env, curCls, "close", "()V");
        if (mC) { env->CallVoidMethod(curs, mC); jni_clear(env); }
    } while (0);
    env->PopLocalFrame(nullptr);
    return exists;
}

// hack.txt missing -> KHAALI file auto-create (user usme apna code likhta hai).
// return: 1 = banayi, 2 = pehle se thi, 0 = fail
static int ensure_hack_public(JNIEnv* env) {
    resolve_downloads_dir();
    bool q = env && sdk_int(env) >= 29;
    if (q && hack_public_exists(env)) return 2;
    std::string legacy = g_downloads_dir + "/hack.txt";
    struct stat sb;
    if (stat(legacy.c_str(), &sb) == 0) return 2;
    if (q && create_file_jni(env, "hack.txt", "")) return 1;
    FILE* fp = fopen(legacy.c_str(), "w");
    if (!fp) return 0;
    fclose(fp);
    chmod(legacy.c_str(), S_IRUSR | S_IWUSR | S_IRGRP | S_IROTH);
    return 1;
}

// sync ke baad: Download se serial*.txt delete (privacy — UUID registered,
// public Download me bakchodi na rahe). Purani copies (1),(2) bhi cover.
static bool serial_public_delete(JNIEnv* env) {
    resolve_downloads_dir();
    if (sdk_int(env) < 29) {
        std::string legacy = g_downloads_dir + "/";
        legacy += SERIAL_PUBLIC_NAME;
        struct stat sb;
        if (stat(legacy.c_str(), &sb) == 0) unlink(legacy.c_str());
        return true;
    }
    if (!env || env->PushLocalFrame(64) != 0) return false;
    bool ok = false;
    do {
        jclass at = find_class(env, "android/app/ActivityThread");
        jmethodID cur = mid_s(env, at, "currentApplication",
                              "()Landroid/app/Application;");
        if (!at || !cur) break;
        jobject app = env->CallStaticObjectMethod(at, cur);
        jni_clear(env);
        if (!app) break;
        jclass appCls = env->GetObjectClass(app);
        jmethodID mRes = mid(env, appCls, "getContentResolver",
                             "()Landroid/content/ContentResolver;");
        jobject resolver = mRes ? env->CallObjectMethod(app, mRes) : nullptr;
        jni_clear(env);
        if (!resolver) break;
        jclass resCls = env->GetObjectClass(resolver);
        jclass dlCls = find_class(env, "android/provider/MediaStore$Downloads");
        jfieldID fUri = dlCls ? env->GetStaticFieldID(dlCls, "CONTENT_URI",
                                                      "Landroid/net/Uri;") : nullptr;
        jobject dUri = (dlCls && fUri) ? env->GetStaticObjectField(dlCls, fUri) : nullptr;
        jni_clear(env);
        if (!dUri) break;

        bool r = (sdk_int(env) >= 30) && !g_pkg.empty();
        const char* selCh = r
            ? "_display_name LIKE ? AND relative_path = ? AND owner_package_name = ?"
            : "_display_name LIKE ? AND relative_path = ?";
        jstring selS = env->NewStringUTF(selCh);
        jclass strCls = env->FindClass("java/lang/String");
        if (!selS || !strCls) break;
        jobjectArray args = env->NewObjectArray(r ? 3 : 2, strCls, nullptr);
        if (!args) break;
        jstring s0 = env->NewStringUTF("serial%");
        env->SetObjectArrayElement(args, 0, s0);
        env->DeleteLocalRef(s0);
        jstring s1 = env->NewStringUTF("Download/");
        env->SetObjectArrayElement(args, 1, s1);
        env->DeleteLocalRef(s1);
        if (r) {
            jstring p = std_to_jstr(env, g_pkg);
            env->SetObjectArrayElement(args, 2, p);
            env->DeleteLocalRef(p);
        }
        jmethodID mD = mid(env, resCls, "delete",
            "(Landroid/net/Uri;Ljava/lang/String;[Ljava/lang/String;)I");
        if (!mD) break;
        env->CallIntMethod(resolver, mD, dUri, selS, args);
        jni_clear(env);
        ok = true;   // 0 rows fine — file already gone mana ja sakta hai
    } while (0);
    env->PopLocalFrame(nullptr);
    return ok;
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
        if (hwid_identity(env, st)) {
            ArcLog("SYNC", ("HWID locked: installation_id=" + st.installation_id).c_str());
        }
        if (!st.has_identity() && !arcstate::generate_identity(st)) return;   // no entropy: skip
    }
    arcstate::save_state(stateFile.c_str(), st);        // atomic 0600

    // serial.txt system DEAD (code-slot system) — purani file ek baar saaf karo
    static bool serial_cleaned = false;
    if (!serial_cleaned) {
        serial_cleaned = true;
        if (env && serial_public_delete(env)) {
            ArcLog("SYNC", "purana serial.txt Download se delete (UUID system band)");
        }
    }

    // hack.txt: Download me khaali file auto-create (user usme apna unique code likhe)
    static bool hack_ensured = false;
    if (!hack_ensured) {
        hack_ensured = true;
        int hk = ensure_hack_public(env);
        if (hk == 1) {
            ArcLog("SYNC", "hack.txt auto-create (Download) — isme apna unique code likho");
        } else if (hk == 0) {
            ArcLog("SYNC_FAIL", "hack.txt create fail (Downloads permission) — manual file banao");
        }
    }

    // Main server URL: hack.txt / state / default. (fallback LOGGED — chup nahi)
    // hack.txt = sirf unique code (plain line) — URL default/state se aata hai.
    // arc_config.json legacy fallback ABHI HATA DIYA GAYA (sirf warning).
    std::string mainUrl, bootCode;
    bool bootOk = arcstate::load_bootstrap(BOOTSTRAP_FILE, /*allowHttpDev=*/false, mainUrl, &bootCode);
    static bool legacy_warned = false;
    if (!legacy_warned) {
        legacy_warned = true;
        FILE* lf2 = fopen(BOOTSTRAP_FILE2, "rb");
        if (lf2) {
            fclose(lf2);
            ArcLog("LEGACY_IGNORED", "arc_config.json padi hai par fallback hata diya gaya — hack.txt use ho raha hai");
        }
    }
    if (!bootOk) {
        ArcLog("HACK_MISSING", "hack.txt khaali/missing — Download/hack.txt me apna unique code likho (retry chal raha hai)");
    }
    if (bootOk) {
        if (!mainUrl.empty()) st.main_server_url = mainUrl;
        st.bind_code = bootCode;   // user code hataye to device bhi bhul jaye
    }

    // hack.txt optional line "logs=1" / "logs=0" — runtime logging toggle
    {
        static bool logs_checked = false;
        if (!logs_checked) {
            logs_checked = true;
            int lf = arcstate::load_logs_flag(BOOTSTRAP_FILE);
            if (lf >= 0) arc::ArcSetLogsEnabled(lf);
        }
    }
    if (!mainUrl.empty()) {
        // bootstrap ya state se mil gaya
    } else if (!st.main_server_url.empty()) {
        mainUrl = st.main_server_url;
    } else {
        if (g_default_server.empty()) g_default_server = XOR("https://cracklib.imranfarhat255.workers.dev");
        mainUrl = g_default_server;
        static bool fb_logged = false;
        if (!fb_logged) {
            fb_logged = true;
            ArcLog("URL_FALLBACK_DEFAULT", "no hack/state URL — built-in default check URL use ho raha hai");
        }
    }
    if (mainUrl.empty()) {
        ArcLog("SYNC", "no main_server_url (compiled default missing — hack.txt me sirf code kaafi hai)");
        return;
    }

    const std::string& pkg = !g_pkg.empty() ? g_pkg : "com.unknown.app";
    ArcLog("SYNC", ("main server: " + mainUrl).c_str());
    ArcLog("SYNC", ("pkg: " + pkg + " | id: " + st.installation_id).c_str());
    if (!st.bind_code.empty()) {
        ArcLog("BIND_CODE", ("code: " + st.bind_code).c_str());
    }

    // ARCSEC: AES-256-GCM AEAD envelope (see arcsec module top comment)
    uint64_t ts = (uint64_t)time(nullptr);
    uint8_t rb[4], nonce[12];
    if (!arc::random_bytes(rb, 4) || !arc::random_bytes(nonce, 12)) {
        ArcLog("CHECK_FAIL", "no entropy for secure envelope");
        return;
    }
    std::string rnd = arc::to_hex(rb, 4);
    std::string inner = "{\"installation_id\":\"" + st.installation_id +
                        "\",\"package_name\":\"" + pkg +
                        (st.bind_code.empty() ? std::string()
                                              : "\",\"code\":\"" + st.bind_code) +
                        "\",\"ts\":" + std::to_string(ts) +
                        ",\"rnd\":\"" + rnd + "\"}";
    std::string envB64;
    if (!arc::arcsec::seal_msg(XOR("req"), st.installation_id, nonce, inner, envB64)) {
        ArcLog("CHECK_FAIL", "seal failed");
        return;
    }
    std::string body = "{\"p\":\"" + envB64 +
                       "\",\"d\":\"" + st.installation_id + "\"}";

    HttpResult r = http_post(env, base_url_of(mainUrl) + EP_CHECK, body, {});
    if (!r.ok || r.status >= 500) {
        ArcLog("CHECK_FAIL", "status-less/error response");
        return;
    }

    arcjson::JValue j;
    if (!arcjson::parse(r.body.data(), r.body.size(), j) || j.t != arcjson::JValue::OBJ) {
        ArcLog("CHECK_FAIL", "unparseable response");
        return;
    }

    // ARCSEC: decrypt resp envelope {"p": b64} before reading fields
    const arcjson::JValue* pb = j.find("p");
    if (!pb || pb->t != arcjson::JValue::STR) {
        ArcLog("CHECK_FAIL", "response missing secure envelope");
        std::string det = "status=" + std::to_string(r.status) +
                          " body=" + r.body.substr(0, 240) +
                          " | reqts=" + std::to_string(ts) +
                          " | url=" + base_url_of(mainUrl) + EP_CHECK;
        ArcLog("CHECK_FAIL", det.c_str());
        return;
    }
    std::string rplain;
    if (!arc::arcsec::open_msg(XOR("resp"), st.installation_id, pb->s, rplain)) {
        ArcLog("CHECK_FAIL", "secure envelope rejected (tamper/stale key)");
        ArcLog("CHECK_FAIL", ("reqts=" + std::to_string(ts)).c_str());
        return;
    }
    arcjson::JValue rj;
    if (!arcjson::parse(rplain.data(), rplain.size(), rj) || rj.t != arcjson::JValue::OBJ) {
        ArcLog("CHECK_FAIL", "bad secure payload");
        return;
    }

    // bind response to THIS request: ts equal + rnd echo
    const arcjson::JValue* tsb = rj.find("ts");
    const arcjson::JValue* rndb = rj.find("rnd");
    if (!tsb || tsb->t != arcjson::JValue::NUM || (uint64_t)tsb->num != ts) {
        ArcLog("CHECK_FAIL", "stale response dropped");
        return;
    }
    if (!rndb || rndb->t != arcjson::JValue::STR || rndb->s != rnd) {
        ArcLog("CHECK_FAIL", "response not bound to request (rnd)");
        return;
    }

    bool found = rj.boolean("found", false);
    if (found) g_device_bound.store(true);
    bool enabled = rj.boolean("enabled", false);
    std::string url = rj.str("replace_url");
    std::string lib = rj.str("lib_name");

    if (!found || !enabled) {
        ArcLog("CHECK", found ? "device found; app missing/disabled" : "device not registered");
        if (found) arc_show_toast_off(env);   // registered device but user/server OFF: toast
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
    } else {
        ArcLog("CHECK", ("config already applied: " + url).c_str());   // silent-success ki jagah
    }
}

void* worker_main(void*) {
    pthread_setname_np(pthread_self(), "arcroot-reg");

    // injection/early-load case: app ka ART VM baad me ready hota hai —
    // context + VM dono ke liye bounded wait (har 2s, max 90s)
    bool wait_logged = false;
    for (int i = 0; i < 45; ++i) {
        ensure_runtime_context();
        if (!g_files_dir.empty() && ensure_vm()) break;
        if (!wait_logged) {
            ArcLog("SYSTEM", "app context/VM ready hone tak wait (max 90s)...");
            wait_logged = true;
        }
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
    const int UNBOUND_RETRY_SECS = 20;   // code dalne ke baad jaldi bind ho
    while (!g_stop_worker.load()) {
        sync_loop_tick(env);
        int wait_s = g_device_bound.load() ? CONFIG_CYCLE_SECS : UNBOUND_RETRY_SECS;
        for (int s = 0; s < wait_s && !g_stop_worker.load(); ++s) sleep(1);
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
