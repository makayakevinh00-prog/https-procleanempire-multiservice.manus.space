import { jar } from "./coffre";
export const cookies = () => jar;
export const headers = () => ({ get: () => null });
