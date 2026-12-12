#pragma once
#include <sqlite3.h>
#include "vendor/json.hpp"
#include <fstream>
#include <memory>
#include <stdexcept>
#include <sstream>

namespace bf {
using Json = nlohmann::json;
class Database {
    sqlite3* db_ = nullptr;
    [[noreturn]] void fail() { throw std::runtime_error(sqlite3_errmsg(db_)); }
public:
    explicit Database(const char* path) {
        if (sqlite3_open(path,&db_) != SQLITE_OK) fail();
        sqlite3_busy_timeout(db_,5000);
    }
    ~Database() { sqlite3_close(db_); }
    void script(const std::string& sql) {
        if (sqlite3_exec(db_,sql.c_str(),nullptr,nullptr,nullptr) != SQLITE_OK) fail();
    }
    void file(const char* path) {
        std::ifstream stream(path);
        if (!stream) throw std::runtime_error("Cannot read database script");
        std::stringstream content;
        content << stream.rdbuf();
        script(content.str());
    }
    Json run(const std::string& sql, std::initializer_list<Json> args = {}) {
        sqlite3_stmt* raw = nullptr;
        if (sqlite3_prepare_v2(db_,sql.c_str(),-1,&raw,nullptr)!=SQLITE_OK) fail();
        std::unique_ptr<sqlite3_stmt,decltype(&sqlite3_finalize)> statement(raw,sqlite3_finalize);
        int index=0;
        for (const auto& value: args) {
            ++index;
            int rc;
            if (value.is_null()) rc=sqlite3_bind_null(raw,index);
            else if (value.is_string()) {
                auto& s=value.get_ref<const std::string&>();
                rc=sqlite3_bind_text(raw,index,s.data(),s.size(),SQLITE_TRANSIENT);
            } else if (value.is_boolean()) rc=sqlite3_bind_int(raw,index,value.get<bool>());
            else rc=sqlite3_bind_int64(raw,index,value.get<long long>());
            if (rc!=SQLITE_OK) fail();
        }
        Json result=Json::array();
        int rc;
        while ((rc=sqlite3_step(raw))==SQLITE_ROW) {
            Json row=Json::object();
            for(int col=0;col<sqlite3_column_count(raw);++col) {
                const char* key=sqlite3_column_name(raw,col);
                switch(sqlite3_column_type(raw,col)) {
                case SQLITE_INTEGER: row[key]=sqlite3_column_int64(raw,col); break;
                case SQLITE_FLOAT: row[key]=sqlite3_column_double(raw,col); break;
                case SQLITE_TEXT: row[key]=reinterpret_cast<const char*>(sqlite3_column_text(raw,col)); break;
                default: row[key]=nullptr;
                }
            }
            result.push_back(std::move(row));
        }
        if(rc!=SQLITE_DONE) fail();
        return result;
    }
    int id() const { return static_cast<int>(sqlite3_last_insert_rowid(db_)); }
    template<class Operation> void transaction(Operation operation) {
        script("BEGIN IMMEDIATE");
        try { operation(); script("COMMIT"); }
        catch (...) { script("ROLLBACK"); throw; }
    }
};
}
