import TS001 from "./TS001/titlescene.js";
import flappy from "./KNwvib38OX/mechanics.js";
import tlal from "./yqhSdjSStl/mechanics.js";
import ES001 from "./ES001/endscene.js";

export const Scenes = [
  {
    scene: TS001,
    config: { width: 720, height: 1280, orientation: "portrait" },
  },
  {
    scene: flappy,
    config: { width: 1080, height: 1920, orientation: "portrait" },
  },
  {
    scene: tlal,
    config: { width: 1920, height: 1080, orientation: "landscape" },
  },
  {
    scene: ES001,
    config: { width: 720, height: 1280, orientation: "portrait" },
  },
];

// Looping back to first scene
export const FirstSceneKey = Scenes[0].name;
