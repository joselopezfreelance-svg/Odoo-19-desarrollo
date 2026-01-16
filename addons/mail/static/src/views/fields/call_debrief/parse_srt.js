/** @odoo-module **/

/**
 * Parses a timestamp in SRT (HH:MM:SS,ms) or VTT (HH:MM:SS.ms) format into seconds.
 * @param {string} timestamp
 * @returns {number}
 **/
function parseTimestamp(timestamp) {
    if (!timestamp) {
        return 0;
    }
    const parts = timestamp.split(":");
    if (parts.length < 3) {
        return 0;
    }
    const secondsParts = parts[2].replace(",", ".").split(".");
    const hours = parseInt(parts[0], 10);
    const minutes = parseInt(parts[1], 10);
    const seconds = parseInt(secondsParts[0], 10);
    const milliseconds = parseInt(secondsParts[1], 10);
    return hours * 3600 + minutes * 60 + seconds + milliseconds / 1000;
}

/**
 * Parses SRT or VTT file content into a structured array.
 * @param {string} timedTextContent The raw SRT or VTT string.
 * @returns {Array<Object>} An array of subtitle objects, e.g.,
 *   [{ startTime: 1.234, endTime: 3.456, text: "Hello world" }, ...]
 **/
export function parseTimedText(timedTextContent) {
    if (!timedTextContent) {
        return [];
    }
    // Remove WEBVTT header and metadata lines
    const cleanedContent = timedTextContent.replace(/WEBVTT.*\n/g, "").replace(/NOTE .*\n/g, "");
    const blocks = cleanedContent.trim().split(/\n\s*\n/);
    return blocks
        .map((block) => {
            const lines = block.split("\n");
            // In SRT, the first line is a sequence number. In VTT, it can be an optional cue identifier.
            // We can ignore it and look for the timestamp line directly.
            const timestampLineIndex = lines.findIndex((line) => line.includes("-->"));
            if (timestampLineIndex === -1 || lines.length < timestampLineIndex + 2) {
                return null;
            }
            const timestampLine = lines[timestampLineIndex];
            const [start, end] = timestampLine.split(" --> ");
            if (!start || !end) {
                return null;
            }
            // Basic validation for timestamp format
            if (start.split(":").length < 3 || end.split(":").length < 3) {
                return null;
            }
            const text = lines.slice(timestampLineIndex + 1).join("\n");
            return {
                startTime: parseTimestamp(start.trim()),
                endTime: parseTimestamp(end.trim()),
                text: text,
            };
        })
        .filter(Boolean); // Filter out any null (invalid) blocks
}
