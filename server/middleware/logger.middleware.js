export function logger(req, res, next) {
  console.log(`\n[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
}

