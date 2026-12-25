/**
 * Free-plan upgrade links, with one UTM medium per place they're shown.
 *
 * @since 1.0.284
 */

/**
 * Internal dependencies
 */
import getLink from '@helpers/getLink'

// Used where no medium of its own is set, e.g. the results-ready banner.
const DEFAULT_MEDIUM = 'AIV Choose Plan New User Link'

const MEDIUMS = {
	free_check_card: 'AIV Free Brand Check New User',
	week_banner: 'AIV New User 7d Upgrade Reminder',
	add_brand: 'AIV Add Brand New Free User',
	regenerate_queries: 'AIV Regenerate Queries New Free User',
	edit_brand: 'AIV Edit Brand New Free User',
	edit_queries: 'AIV Query Status New Free User',
	pause_tracking: 'AIV Deactivate Brand New Free User',
}

// Pricing page, not a fixed plan, so plans can change without a plugin update.
export const getUpgradeUrl = ( trigger ) =>
	getLink( 'ai-pricing', MEDIUMS[ trigger ] || DEFAULT_MEDIUM )
