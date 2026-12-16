"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MIN_PASSWORD_LENGTH = void 0;
exports.passwordProblem = passwordProblem;
exports.MIN_PASSWORD_LENGTH = 10;
/** bcrypt ignores everything after 72 bytes, so longer passwords would be silently cut. */
const MAX_PASSWORD_BYTES = 72;
const COMMON = new Set([
    "1234567890", "0123456789", "12345678910", "qwertyuiop", "password123", "password1234",
    "teacher123", "teacher1234", "administrator", "qwerty12345", "tanymtor123",
]);
/** Returns a user-facing problem or null when the password is acceptable. */
function passwordProblem(password, email = "") {
    if (password.length < exports.MIN_PASSWORD_LENGTH)
        return `Пароль должен содержать минимум ${exports.MIN_PASSWORD_LENGTH} символов`;
    if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES)
        return "Пароль слишком длинный: до 72 латинских или 36 русских символов";
    const lower = password.toLowerCase();
    if (COMMON.has(lower) || new Set(lower).size < 4)
        return "Пароль слишком простой, придумайте другой";
    if (email && (lower === email.toLowerCase() || lower === email.toLowerCase().split("@")[0]))
        return "Пароль не должен совпадать с email";
    return null;
}
