// A visit stores IDs and camera coordinates, never textures or a second copy of the book.
// Kept in this tab only. Browser history, saved marks and the reading position are separate.
/** @type {{entries:Vista[],index:number,pick:number,capacity:number,frozen?:boolean,resize?:ResizeObserver|null}} */
export const trail = { entries: [], index: -1, pick: -1, capacity: 40 };
