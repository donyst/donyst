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
  blue: {
    dark: {
      bg: "#0E141D", border: "#263547", ink: "#F0F4F9", muted: "#9FB0C3", accent: "#58A6FF", shine: "#E3F0FF",
      cells: ["#192330", "#173A63", "#1F5FA8", "#3B8EF0", "#9CCBFF"],
      tones: ["#151D29", "#17304E", "#1C4A7E", "#2A70C2", "#4C9BF5", "#9CCBFF", "#EAF4FF"],
    },
    light: {
      bg: "#FAFCFF", border: "#D5E1EE", ink: "#111C2B", muted: "#51647A", accent: "#0B5CAD", shine: "#0A2F5C",
      cells: ["#EAF0F7", "#BFDBFA", "#74B0F2", "#2478D6", "#0A4486"],
      tones: ["#111C2B", "#0A376B", "#0F56A3", "#2478D6", "#74B0F2", "#BFDBFA", "#ECF4FD"],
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
