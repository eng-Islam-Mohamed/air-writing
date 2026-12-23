// Measures the letters away from the page, so the camera picture never stops while it works.
import { measure } from "./judge.js";

onmessage = ({ data: { id, lines, guide, text, style } }) => postMessage({ id, measured: measure(lines, guide, text, style) });
