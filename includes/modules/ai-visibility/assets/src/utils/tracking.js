/* global mixpanel */

/**
 * AI Visibility Mixpanel events.
 *
 * @since 1.0.284
 */

/**
 * External dependencies
 */
import { get } from 'lodash'

// rankMath.tracking and Mixpanel are only loaded when usage tracking is enabled.
export const trackEvent = ( event, properties = {} ) => {
	const tracking = get( window, 'rankMath.tracking' )
	if ( ! tracking || 'undefined' === typeof mixpanel ) {
		return
	}

	const { plugin, email, language, path } = tracking
	mixpanel.identify( email )
	mixpanel.track( event, {
		context: 'wp_plugin',
		brand: 'rankmath',
		application: 'rankmath',
		plugin,
		path,
		language,
		...properties,
	} )
}
