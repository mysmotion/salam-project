const ApiError = require('../utils/ApiError');
// Never log errors with SQL values, provider payloads, headers or URLs: they
// may contain private gateway credentials. Return only controlled errors.
function action(fn) {
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    try { await fn(req, res, req.app.locals.payments); }
    catch (error) {
      next(error instanceof ApiError ? error : new ApiError(503, 'Service de commande temporairement indisponible. Vérifiez votre commande avant de réessayer.'));
    }
  };
}
exports.create = action(async (req, res, service) => res.status(201).json({ success: true, data: await service.create(req.body, req.customer?.id) }));
exports.status = action(async (req, res, service) => res.json({ success: true, data: await service.status(req.body.checkoutKey, req.customer?.id) }));
exports.availability = action(async (req, res, service) => res.json({ success: true, data: service.availability() }));
