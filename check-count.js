const fs = require('fs');
const path = require('path');

function countFiles(dir) {
  let count = 0;
  const fileList = [];
  
  function traverse(currentDir, relativePath = '') {
    try {
      const items = fs.readdirSync(currentDir);
      
      for (const item of items) {
        const fullPath = path.join(currentDir, item);
        const itemRelativePath = path.join(relativePath, item);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory()) {
          traverse(fullPath, itemRelativePath);
        } else {
          count++;
          fileList.push(itemRelativePath);
        }
      }
    } catch (error) {
      // Skip directories we can't read
    }
  }
  
  traverse(dir);
  return { count, fileList };
}

const result = countFiles('.');
console.log(`\n=== FILE COUNT REPORT ===`);
console.log(`Total files: ${result.count}`);
console.log(`\nFile list (${result.count} files):`);
result.fileList.sort().forEach((file, index) => {
  console.log(`${(index + 1).toString().padStart(3)}. ${file}`);
});

if (result.count <= 100) {
  console.log(`\n${result.count} <= 100 files: ${result.count <= 100 ? 'YES' : 'NO'}`);
  console.log('Status: READY TO SHARE');
} else {
  console.log(`\nStatus: ${result.count - 100} files over limit`);
}
