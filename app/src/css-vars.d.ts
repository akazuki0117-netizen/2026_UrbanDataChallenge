import "react";

// style に CSS 変数（--fill など）を書けるようにする
declare module "react" {
  interface CSSProperties {
    [name: `--${string}`]: string | number | undefined;
  }
}
