// Komut paletinde eş anlamlılar: başka programlardaki ya da günlük dildeki adlar (ADR 0085).
// Yalnızca sözcük başından eşleşir; komutun kendi adındaki eşleşme her zaman öndedir.

export const ACTION_KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  "layer.bendWithBones": ["bind", "rig", "skin", "attach", "deform", "flexible"],
  "layer.boneLayer": ["rig", "skeleton", "bind", "armature"],
  "layer.frameByFrame": ["switch", "cel", "traditional", "hand drawn"],
  "layer.emitParticles": ["confetti", "emitter", "rain", "snow"],
  "layer.effects": ["shadow", "blur", "glow", "multiply", "opacity"],
  "layer.depth": ["parallax", "multiplane", "z"],
  "layer.path": ["motion path", "guide path"],
  "layer.time": ["speed", "offset", "delay", "slow"],
  "layer.convertToSymbol": ["component", "instance", "reuse", "nested"],
  "layer.comps": ["visibility", "variants"],
  "tool.manipulate-bones": ["pose", "ik", "inverse kinematics", "rig", "rotate bone"],
  "tool.translate-bone": ["ik target", "stretch", "squash", "move bone"],
  "tool.add-bone": ["rig", "skeleton", "joint"],
  "tool.bone-strength": ["influence", "weights"],
  "tool.paint-weights": ["influence", "skinning", "bind points"],
  "tool.curve": ["smooth", "bezier", "curvature"],
  "tool.add-point": ["pen", "bezier", "path"],
  "tool.pencil": ["freehand", "draw"],
  "tool.paint-bucket": ["fill", "color"],
  "tool.simplify": ["smooth", "reduce points", "clean", "strength"],
  "tool.scale": ["resize", "size", "enlarge", "shrink", "grow", "bigger", "smaller"],
  "tool.warp-mesh": ["smart warp", "deform", "mesh", "puppet"],
  "tool.draw-mesh": ["smart warp", "puppet", "bend picture", "deform image", "triangulate"],
  "tool.camera": ["pan", "zoom", "track"],
  "tool.select": ["arrow", "pick"],
  "tool.weld": ["join", "merge points"],
  "tool.line-width": ["thickness", "pressure"],
  "tool.magnet": ["push points", "soft selection"],
  "tool.liquify": ["push", "twirl", "pinch"],
  "file.importAudio": ["sound", "music", "lip sync", "voice"],
  "file.importImage": ["picture", "photo", "png", "jpg", "background"],
  "file.importPsd": ["photoshop"],
  "file.importSvg": ["illustrator", "inkscape", "vector"],
  "file.importSequence": ["png sequence", "rotoscope"],
  "file.importVideo": ["rotoscope", "mp4", "reference"],
  "file.export": ["render", "mp4", "gif", "video", "lottie", "sprite sheet"],
  "file.documentSettings": ["fps", "frame rate", "resolution", "size", "background"],
  "animation.onionSkin": ["ghost", "light table"],
  "animation.actions": ["smart bone", "dials", "loop"],
  "animation.poses": ["pose library"],
  "animation.exposureSheet": ["x-sheet", "timing", "dope sheet"],
  "animation.autoColor": ["cleanup", "ink and paint"],
  "animation.addMarker": ["label", "cue"],
  "edit.flipHorizontal": ["mirror", "reflect"],
  "edit.flipVertical": ["mirror", "reflect"],
  "edit.copyStyle": ["eyedropper", "format painter"],
  "view.motionPath": ["trajectory", "arc"],
  "view.fit": ["zoom to fit", "reset view"],
  "window.palette": ["swatches", "colors"],
  "window.history": ["undo list"],
  "window.library": ["assets", "reuse"],
  "help.shortcuts": ["keys", "hotkeys"],
  "help.tour": ["tutorial", "learn"],
};

/** Sorgu bir eş anlamlının (ya da içindeki bir sözcüğün) başıyla eşleşirse puanı, yoksa `null`. */
export function keywordScore(query: string, id: string): number | null {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return null;
  const words = ACTION_KEYWORDS[id] ?? [];
  if (words.some((w) => w === q)) return 480;
  if (words.some((w) => w.startsWith(q))) return 470;
  return words.some((w) => w.split(" ").some((part) => part.startsWith(q))) ? 300 : null;
}
