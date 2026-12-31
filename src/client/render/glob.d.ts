interface ImportMeta { glob(patterns: string[], options: { query: '?url'; import: 'default'; eager: true }): Record<string, string> }
declare module '*.bin?url' { const url: string; export default url }
