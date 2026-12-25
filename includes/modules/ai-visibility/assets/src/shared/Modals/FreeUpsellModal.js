/**
 * Free-plan upgrade modal; the title (and for `used_elsewhere` the intro) changes with what opened it.
 *
 * @since 1.0.284
 */

/**
 * WordPress dependencies
 */
import { __, sprintf } from '@wordpress/i18n'
import { Modal, Icon } from '@wordpress/components'
import { close, check } from '@wordpress/icons'

/**
 * Internal dependencies
 */
import Button from '../components/Button'
import { getUpgradeUrl } from '../../utils/upgradeLinks'
import { trackEvent } from '../../utils/tracking'
import { getSiteLabel } from '../../utils/siteLabel'
import './FreeUpsellModal.scss'

const getTitles = () => ( {
	add_brand: __( 'Add more brands', 'seo-by-rank-math' ),
	used_elsewhere: __( 'Analyze this site', 'seo-by-rank-math' ),
	edit_brand: __( 'Edit your brand details', 'seo-by-rank-math' ),
	regenerate_queries: __( 'Regenerate your queries', 'seo-by-rank-math' ),
	edit_queries: __( 'Edit your queries', 'seo-by-rank-math' ),
	pause_tracking: __( 'Pause or resume tracking', 'seo-by-rank-math' ),
	ready_banner: __( 'Track your brand’s AI Visibility every week', 'seo-by-rank-math' ),
	week_banner: __( 'Track your brand’s AI Visibility every week', 'seo-by-rank-math' ),
} )

// The `limit` reported with upgrade events.
export const getLimitForTrigger = ( trigger ) =>
	'week_banner' === trigger ? 'ai_visibility_refresh' : 'ai_visibility'

// No prices: the pricing page shows the current ones.
const getPlans = () => [
	{
		id: 'ai_starter',
		name: __( 'Starter', 'seo-by-rank-math' ),
		tagline: __( 'For beginners', 'seo-by-rank-math' ),
		brands: __( '1 brand', 'seo-by-rank-math' ),
	},
	{
		id: 'ai_creator',
		name: __( 'Creator', 'seo-by-rank-math' ),
		tagline: __( 'For mid-size content creators', 'seo-by-rank-math' ),
		brands: __( '10 brands', 'seo-by-rank-math' ),
	},
]

const getIntro = ( trigger, siteUrl ) => {
	const site = 'used_elsewhere' === trigger ? getSiteLabel( siteUrl ) : ''
	if ( site ) {
		/* translators: %s: site the free analysis was run on */
		return sprintf( __( 'You\'ve already used your one-time free analysis on %s. With a Rank Math AI plan, you can:', 'seo-by-rank-math' ), site )
	}

	return __( 'You\'ve already used your one-time free analysis. With a Rank Math AI plan, you can:', 'seo-by-rank-math' )
}

const FreeUpsellModal = ( { trigger, siteUrl = null, onClose } ) => {
	const ns = 'rank-math-ai-visibility-free-upsell'
	const title = getTitles()[ trigger ] || getTitles().add_brand

	const onSeePlans = () => trackEvent( 'upgrade_message_clicked', {
		limit: getLimitForTrigger( trigger ),
		plan: 'all',
		trigger,
	} )

	return (
		<Modal
			onRequestClose={ onClose }
			className={ ns }
			overlayClassName="rank-math-modal-overlay rank-math-ai-visibility-content-overlay"
			aria={ { labelledby: `${ ns }-title` } }
			__experimentalHideHeader
		>
			<Button
				variant=""
				onClick={ onClose }
				className={ `${ ns }__close` }
				label={ __( 'Close', 'seo-by-rank-math' ) }
			>
				<Icon icon={ close } size={ 24 } />
			</Button>

			<div className={ `${ ns }__body` }>
				<h2 id={ `${ ns }-title` } className={ `${ ns }__title` }>{ title }</h2>

				<p className={ `${ ns }__intro` }>
					{ getIntro( trigger, siteUrl ) }
				</p>

				<ul className={ `${ ns }__checks` }>
					<li><Icon icon={ check } size={ 16 } />{ __( 'Track your AI Visibility score daily or weekly', 'seo-by-rank-math' ) }</li>
					<li><Icon icon={ check } size={ 16 } />{ __( 'See mentions, citations and competitors change over time', 'seo-by-rank-math' ) }</li>
					<li><Icon icon={ check } size={ 16 } />{ __( 'Add brands, edit brand details and regenerate queries', 'seo-by-rank-math' ) }</li>
				</ul>

				<div className={ `${ ns }__plans` }>
					{ getPlans().map( ( plan ) => (
						<div className={ `${ ns }__plan` } key={ plan.id }>
							<div className={ `${ ns }__plan-info` }>
								<b className={ `${ ns }__plan-name` }>{ plan.name }</b>
								<span className={ `${ ns }__plan-tag` }>{ plan.tagline }</span>
							</div>
							<div className={ `${ ns }__plan-brands` }>
								<b>{ plan.brands }</b>
								<span>{ __( 'tracked', 'seo-by-rank-math' ) }</span>
							</div>
						</div>
					) ) }
				</div>

				<div className={ `${ ns }__actions` }>
					<button type="button" className={ `${ ns }__later` } onClick={ onClose }>
						{ __( 'Maybe later', 'seo-by-rank-math' ) }
					</button>
					<a
						className={ `${ ns }__all-plans` }
						href={ getUpgradeUrl( trigger ) }
						target="_blank"
						rel="noopener noreferrer"
						onClick={ onSeePlans }
					>
						{ __( 'Choose my plan', 'seo-by-rank-math' ) }
					</a>
				</div>
			</div>
		</Modal>
	)
}

FreeUpsellModal.displayName = 'FreeUpsellModal'

export default FreeUpsellModal
