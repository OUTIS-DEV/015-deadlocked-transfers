export type Logger = (line: string) => void;

export const consoleLogger: Logger = (line) => console.log(`${new Date().toISOString()} ${line}`);
