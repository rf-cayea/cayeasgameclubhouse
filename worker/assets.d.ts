declare module 'clubhouse:assets' {
  const assets: Record<string, { type: string; gzip?: boolean; data: string; etag: string }>;
  export default assets;
}
