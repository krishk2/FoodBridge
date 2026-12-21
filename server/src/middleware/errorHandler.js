export default (err, _req, res, _next) => {
  let status = err.statusCode || 500;
  let message = err.message || 'Something went wrong';
  if (err.name === 'ZodError') {
    status = 400;
    message = err.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join(', ');
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid identifier';
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors)
      .map((x) => x.message)
      .join(', ');
  } else if (err.code === 11000) {
    status = 409;
    message = 'An account with this email already exists';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Your session is invalid or expired';
  }
  if (status >= 500) {
    console.error('[FoodBridge API 500]', err);
  }
  res.status(status).json({ message });
};
