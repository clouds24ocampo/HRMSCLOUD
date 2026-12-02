import hrmsConfig from "./hrms/eslint.config.mjs";

export default [
  ...hrmsConfig,
  {
    ignores: [
      "worksync-kit/**",
      "backups/**",
      "docs/**",
      "node_modules/**",
      "hrms/node_modules/**",
      "hrms/.next/**",
    ],
  },
];
