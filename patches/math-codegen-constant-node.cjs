// Adapted from math-codegen 0.4.3, Copyright (c) 2015 Mauricio Poppe (MIT).
module.exports = function constantNode(node) {
  // Raw array elements skip the numeric factory and still need string quoting.
  const value =
    node.valueType === "string" ? JSON.stringify(node.value) : node.value;
  return this.options.raw ? value : this.options.factory + "(" + value + ")";
};
