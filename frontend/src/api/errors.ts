/** A rule the server refused, with the form field it belongs to when there is one. */
export class RuleError extends Error {
  constructor(message: string, readonly field?: string) { super(message); }
}
