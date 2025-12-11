export type IRNode = {
  id: string;
  name?: string;
  type?: string;
  visible?: boolean;
  svgContent?: unknown;
  content?: {
    type?: string;
    nodes?: IRNode[];
  };
};
