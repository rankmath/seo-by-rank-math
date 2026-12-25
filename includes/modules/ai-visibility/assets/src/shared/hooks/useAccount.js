/**
 * Loads the account's plan rules and notice state from GET /me.
 *
 * @since 1.0.284
 */

/**
 * WordPress dependencies
 */
import { useState, useEffect, useCallback } from '@wordpress/element'

/**
 * Internal dependencies
 */
import { getMe, dismissNotice } from '../services/api/aiVisibilityApi'

const useAccount = ( { skip = false } = {} ) => {
	const [ me, setMe ] = useState( null )
	const [ loading, setLoading ] = useState( ! skip )
	const [ isGated, setIsGated ] = useState( false )
	const [ notices, setNotices ] = useState( {} )

	useEffect( () => {
		if ( skip ) {
			return
		}

		let cancelled = false

		getMe()
			.then( ( data ) => {
				if ( cancelled ) {
					return
				}
				setMe( data ?? null )
				setNotices( data?.notices ?? {} )
			} )
			.catch( ( err ) => {
				if ( cancelled ) {
					return
				}
				// 403: the plan has no AI Visibility. Other errors render the page ungated; the backend still enforces.
				setIsGated( 'aiv_plan_limit' === err?.code )
			} )
			.finally( () => {
				if ( ! cancelled ) {
					setLoading( false )
				}
			} )

		return () => {
			cancelled = true
		}
	}, [ skip ] )

	// Hide at once, save in the background.
	const markNotice = useCallback( ( notice ) => {
		setNotices( ( prev ) => ( { ...prev, [ notice ]: prev[ notice ] || Math.floor( Date.now() / 1000 ) } ) )
		dismissNotice( notice ).catch( () => {} )
	}, [] )

	return { me, loading, isGated, notices, markNotice }
}

export default useAccount
