import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function publicAssetPath(path: string): string {
  if (!path.startsWith('/')) return path;
  if (process.env.NEXT_PUBLIC_GITHUB_PAGES === 'true') {
    return `/ZESTA${path}`;
  }
  return path;
}
