import { defineConfig } from "vite";

// 아티팩트 페이지에서도 열 수 있게 주소를 상대 경로로 둔다.
export default defineConfig({ base: "./", build: { target: "es2022", chunkSizeWarningLimit: 2500 } });
