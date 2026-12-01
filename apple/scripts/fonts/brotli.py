# brotli shim: decompress with node's built-in zlib
import subprocess
def decompress(data):
    return subprocess.run(['node', '-e', 'process.stdout.write(require("zlib").brotliDecompressSync(require("fs").readFileSync(0)))'],
                          input=data, capture_output=True, check=True).stdout
