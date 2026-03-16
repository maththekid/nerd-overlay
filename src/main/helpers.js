const colorMapping = {
    'blue': '#5555FF',
    'green': '#55FF55',
    'cyan': '#55FFFF',
    'red': '#FF5555',
    'yellow': '#FFFF55',
    'white': '#FFFFFF',
    'gray': '#555555',
    'pink': '#FF55FF',
    'orange': '#FFAA00'
};

function calculateRatio(n1, n2) {
    if (!n1) return '0.00';
    if (!n2) return n1.toFixed(2);
    return (n1 / n2).toFixed(2);
}

module.exports = { colorMapping, calculateRatio };
