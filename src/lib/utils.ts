import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const pct = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));
