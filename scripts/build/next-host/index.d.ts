export declare function withBun<T>(
  nextConfig: T | ((phase: string, ctx: unknown) => T | Promise<T>),
  options?: {
    alias?: Record<string, string>;
    dedupe?: string[];
    root?: string | false;
    transpileSources?: boolean;
    freezeBuildConfig?: boolean;
    projectDir?: string;
    reactCompiler?: boolean;
    typedRoutes?: boolean;
    cacheComponents?: boolean;
    bundler?: "turbopack";
  },
): (phase: string, ctx: any) => Promise<import("next").NextConfig>;
