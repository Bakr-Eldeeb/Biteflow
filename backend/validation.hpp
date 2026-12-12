#pragma once
#include "db.hpp"
#include <string>

namespace bf {
struct Error { int status; std::string message; };
void require(bool valid, std::string message, int status=400) {
    if (!valid) throw Error{status,std::move(message)};
}
std::string stringField(const Json& body,const char* key,size_t max,bool required=true) {
    auto value=body.value(key,std::string{});
    require(value.size()<=max && (!required || !value.empty()) && value.find('\0')==std::string::npos,
            std::string("Invalid ")+key);
    return value;
}
int number(const Json& body,const char* key,int minimum,int maximum) {
    auto& value=body.at(key);
    require(value.is_number_integer() && value>=minimum && value<=maximum,std::string("Invalid ")+key);
    return value.get<int>();
}
Json first(const Json& rows,const char* error="Record not found") {
    require(!rows.empty(),error,404);
    return rows.front();
}
struct Actor {
    int id;
    std::string role;
    void only(const char* expected) const { require(role==expected,"Access denied",403); }
};
}
