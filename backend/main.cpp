#include "application.hpp"
#include <cstdlib>
#include <iostream>

using namespace bf;

int main(int argc,char** argv) try {
    const auto path=std::getenv("BITEFLOW_DB");
    const auto demo=std::getenv("BITEFLOW_DEMO");
    const auto port=std::getenv("BITEFLOW_PORT");
    const auto startupId=std::getenv("BITEFLOW_STARTUP_ID");
    const auto bind=std::getenv("BITEFLOW_BIND");
    const auto mode=std::getenv("BITEFLOW_ENV");
    Application application(path?path:"biteflow.sqlite",demo && std::string(demo)=="1",mode && std::string(mode)=="production");
    if(argc==3 && std::string(argv[1])=="--init-admin") {
        std::string password;std::getline(std::cin,password);
        application.bootstrapAdmin(argv[2],password);
        std::cout << "Initial administrator created.\n";return 0;
    }
    if(argc!=1) throw std::invalid_argument("Usage: biteflow [--init-admin EMAIL]");
    crow::SimpleApp app;
    app.loglevel(crow::LogLevel::Warning);
    CROW_ROUTE(app,"/api/<path>").methods(crow::HTTPMethod::Get,crow::HTTPMethod::Post,crow::HTTPMethod::Patch,crow::HTTPMethod::Delete)
    ([&](const crow::request& req,const std::string& path){
        Json response;
        int code=200;
        try { response=application.dispatch(req,path,code); }
        catch(const Error& error) { code=error.status; response={{"error",error.message}}; }
        catch(const Json::exception&) { code=400; response={{"error","Invalid JSON fields"}}; }
        catch(const std::invalid_argument& error) { code=400; response={{"error",error.what()}}; }
        catch(const std::exception& error) {
            std::string message=error.what();
            code=message.find("constraint failed")!=std::string::npos?409:500;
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
    app.bindaddr(bind?bind:"127.0.0.1").port(port?std::stoi(port):8080).concurrency(4).run();
} catch(const Error& error) {
    std::cerr << "BiteFlow startup: " << error.message << '\n';return 1;
} catch(const std::exception& error) {
    std::cerr << "BiteFlow backend startup failed: " << error.what() << '\n';
    return 1;
}
