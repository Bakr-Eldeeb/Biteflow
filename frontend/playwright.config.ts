import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/lib/chromium/chromium')?'/usr/bin/chromium':undefined);
export default defineConfig({
  testDir:'tests', workers:1, timeout:45000,
  use:{
    baseURL:'http://127.0.0.1:5191', actionTimeout:9000, viewport:{width:1440,height:900},
    launchOptions:{executablePath,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader',...(process.env.BITEFLOW_BROWSER_SINGLE==='1'?['--single-process','--no-zygote','--no-proxy-server']:[])]},
    trace:'retain-on-failure'
  },
  webServer:{command:'../scripts/browser-servers.sh',url:'http://127.0.0.1:5191/api/health',timeout:45000,reuseExistingServer:false}
});
