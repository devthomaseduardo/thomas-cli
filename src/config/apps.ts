export interface AppConfig {
  name: string;
  command: string;
  args?: string[];
}

export const apps: Record<"vscode" | "antigravity" | "webstorm" | "postman" | "chrome", AppConfig> = {
  vscode: {
    name: "Visual Studio Code",
    command: "code",
    args: ["."]
  },

  antigravity: {
    name: "Antigravity IDE",
    command: "agy",
    args: ["."]
  },

  webstorm: {
    name: "WebStorm",
    command: "/mnt/storage/dev/apps/webstorm/bin/webstorm",
    args: ["."]
  },

  postman: {
    name: "Postman",
    command: "postman"
  },

  chrome: {
    name: "Google Chrome",
    command: "google-chrome"
  }
};