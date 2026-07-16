export function isOutlookEnabled(): boolean {
  return process.env.OUTLOOK_ENABLED === "true";
}
