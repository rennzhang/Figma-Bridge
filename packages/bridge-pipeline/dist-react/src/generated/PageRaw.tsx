import React from "react";
export function PageRaw() {
  return <body><div style={{
      display: "flex"
    }}><div className="card" style={{
        width: "100px"
      }}><div className="inner"><div style={{
            color: "red"
          }}>Item 1</div><span>Detail</span></div></div><div className="card" style={{
        width: "100px"
      }}><div className="inner"><div style={{
            color: "blue"
          }}>Item 2</div><span>Detail</span></div></div><div className="card" style={{
        width: "100px"
      }}><div className="inner"><div style={{
            color: "green"
          }}>Item 3</div><span>Detail</span></div></div></div></body>;
}