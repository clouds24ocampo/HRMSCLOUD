import hrmsConfig from "./hrms/eslint.config.mjs";

const rootEslintConfig = [
  ...hrmsConfig,
  {
    ignores: [
      ".agents/**",
      ".claude/**",
      ".codex/**",
      ".impeccable/**",
      "graphify-out/**",
      "worksync-kit/**",
      "backups/**",
      "docs/**",
      "node_modules/**",
      "hrms/node_modules/**",
      "hrms/.next/**",
    ],
  },
];

export default rootEslintConfig;
