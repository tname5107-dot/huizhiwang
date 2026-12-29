import { Router } from 'express'
import { authenticate } from '../../middleware/auth.js'
import { requireAdmin } from '../../middleware/admin.js'
import { reviewAdminRouter } from './review.js'
import { keywordsAdminRouter } from './keywords.js'
import { forbiddenAdminRouter } from './forbidden.js'
import { announcementsAdminRouter } from './announcements.js'
import { figuresAdminRouter } from './figures.js'
import { analyticsAdminRouter } from './analytics.js'

export const adminRouter = Router()
adminRouter.use(authenticate, requireAdmin)
adminRouter.use('/review', reviewAdminRouter)
adminRouter.use('/analytics', analyticsAdminRouter)
adminRouter.use('/keywords', keywordsAdminRouter)
adminRouter.use('/forbidden-items', forbiddenAdminRouter)
adminRouter.use('/announcements', announcementsAdminRouter)
adminRouter.use('/figures', figuresAdminRouter)
