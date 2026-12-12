#include "application.hpp"
#include <cstdlib>
#include <iostream>

using namespace bf;
using namespace std;

int main(int argc,char** argv) try {
    const auto path=getenv("BITEFLOW_DB");
    const auto demo=getenv("BITEFLOW_DEMO");
    const auto port=getenv("BITEFLOW_PORT");
    const auto startupId=getenv("BITEFLOW_STARTUP_ID");
    const auto bind=getenv("BITEFLOW_BIND");
    const auto mode=getenv("BITEFLOW_ENV");
    Application application(path?path:"biteflow.sqlite",demo && string(demo)=="1",mode && string(mode)=="production");
    if(argc==3 && string(argv[1])=="--init-admin") {
        string password;getline(cin,password);
        application.bootstrapAdmin(argv[2],password);
        cout << "Initial administrator created.\n";return 0;
    }
    if(argc!=1) throw invalid_argument("Usage: biteflow [--init-admin EMAIL]");
    crow::SimpleApp app;
    app.loglevel(crow::LogLevel::Warning);
    CROW_ROUTE(app,"/api/<path>").methods(crow::HTTPMethod::Get,crow::HTTPMethod::Post,crow::HTTPMethod::Patch,crow::HTTPMethod::Delete)
    ([&](const crow::request& req,const string& path){
        Json response;
        int code=200;
        try { response=application.dispatch(req,path,code); }
        catch(const Error& error) { code=error.status; response={{"error",error.message}}; }
        catch(const Json::exception&) { code=400; response={{"error","Invalid JSON fields"}}; }
        catch(const invalid_argument& error) { code=400; response={{"error",error.what()}}; }
        catch(const exception& error) {
            string message=error.what();
            code=message.find("constraint failed")!=string::npos?409:500;
            response={{"error",code==409?"Record conflicts with existing data":"Request could not be completed"}};
            trace("[ERROR] Database or application operation failed");
        }
        crow::response answer(code,response.dump());
        answer.set_header("Content-Type","application/json; charset=utf-8");
        answer.set_header("Cache-Control","no-store");
        answer.set_header("X-Content-Type-Options","nosniff");
        if (startupId && path=="health" && code==200) answer.set_header("X-BiteFlow-Startup",startupId);
        return answer;
    });
    app.bindaddr(bind?bind:"127.0.0.1").port(port?stoi(port):8080).concurrency(4).run();
} catch(const Error& error) {
    cerr << "BiteFlow startup: " << error.message << '\n';return 1;
} catch(const exception& error) {
    cerr << "BiteFlow backend startup failed: " << error.what() << '\n';
    return 1;
}
