// Palettes. `palette` in profile.config.json picks one of these.
//
// cells: heat ramp, empty -> hottest. tones: portrait ramp, darkest -> lightest.
// accent is the only ramp colour used for text, so it is contrast-tested.

export const PALETTES = {
  amber: {
    dark: {
      bg: "#0F141B", border: "#2B3440", ink: "#F0F3F6", muted: "#A3AFBB", accent: "#F2B01E", shine: "#FFF0C2",
      cells: ["#1B232D", "#493711", "#8C6817", "#F2B01E", "#FFDC85"],
      tones: ["#171C24", "#33291A", "#6B5015", "#B9871A", "#F2B01E", "#FFDC85", "#FFF6DF"],
    },
    light: {
      bg: "#FDFCF9", border: "#E6DFCF", ink: "#221C12", muted: "#6A5F4C", accent: "#935405", shine: "#5B3509",
      cells: ["#F3EFE4", "#FADF9E", "#F0B93C", "#CC8209", "#884807"],
      tones: ["#221C12", "#5B3509", "#935405", "#CC8209", "#F0B93C", "#FADF9E", "#FBF3DF"],
    },
  },
  rose: {
    dark: {
      bg: "#16121A", border: "#3D2735", ink: "#F8F5F7", muted: "#BFA8B4", accent: "#FF7DA3", shine: "#FFE0EA",
      cells: ["#281C27", "#552038", "#A0274F", "#E83A6C", "#FF8DAE"],
      tones: ["#201720", "#421A2D", "#7C2041", "#BE2C58", "#E83A6C", "#FF8DAE", "#FFEAF0"],
    },
    light: {
      bg: "#FDFAFB", border: "#EBD8E0", ink: "#241721", muted: "#725765", accent: "#A81C4C", shine: "#5E1733",
      cells: ["#F5EBF0", "#FAC8D7", "#F58CAB", "#E83A6C", "#A81C4C"],
      tones: ["#241721", "#5E1733", "#A81C4C", "#E83A6C", "#F58CAB", "#FAC8D7", "#FBEFF3"],
    },
  },
};
