import React from "react";
import { Component_d782e580 } from "./components/Component_d782e580";
import { Component_36f17300 } from "./components/Component_36f17300";
export function Page() {
  return <div className="viewport"><div className="card-list"><Component_d782e580 text1="Card Title 1" src12="img1.jpg" text23="This is some content for card 1." text34="Action 1" /><Component_d782e580 text1="Card Title 2" src12="img2.jpg" text23="This is some content for card 2." text34="Action 2" /></div><div className="feature-section bg-gray-100 p-8"><h2 className="text-3xl font-bold mb-4">Features</h2><div className="grid grid-cols-3 gap-4"><Component_36f17300 text1="Feature A" text2="Description A" /><Component_36f17300 text1="Feature B" text2="Description B" /><Component_36f17300 text1="Feature C" text2="Description C" /><div className="feature-footer mt-8"><p>Footer text line 1</p><p>Footer text line 2</p><p>Footer text line 3</p><button>Read More</button></div></div></div></div>;
}