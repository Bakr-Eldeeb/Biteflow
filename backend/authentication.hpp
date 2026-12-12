#pragma once
#include <openssl/crypto.h>
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <openssl/sha.h>
#include <string>

namespace bf {
using namespace std;
string hex(const unsigned char* bytes,size_t count) {
    static constexpr char alphabet[]="0123456789abcdef";
    string output;
    for(size_t i=0;i<count;++i) { output+=alphabet[bytes[i]>>4]; output+=alphabet[bytes[i]&15]; }
    return output;
}
string randomToken() {
    unsigned char bytes[32];
    if(RAND_bytes(bytes,sizeof bytes)!=1) throw runtime_error("Entropy unavailable");
    return hex(bytes,sizeof bytes);
}
string digest(const string& token) {
    unsigned char bytes[SHA256_DIGEST_LENGTH];
    SHA256(reinterpret_cast<const unsigned char*>(token.data()),token.size(),bytes);
    return hex(bytes,sizeof bytes);
}
string hashPassword(const string& password,const string& salt) {
    unsigned char bytes[32];
    if(PKCS5_PBKDF2_HMAC(password.data(),password.size(),
        reinterpret_cast<const unsigned char*>(salt.data()),salt.size(),600000,EVP_sha256(),sizeof bytes,bytes)!=1)
        throw runtime_error("Password hashing failed");
    return salt+hex(bytes,sizeof bytes);
}
}
