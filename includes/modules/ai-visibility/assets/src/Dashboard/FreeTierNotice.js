/**
 * Free-plan banner (`ready` or `week`), shown on this page until closed.
 *
 * @since 1.0.284
 */

/**
 * WordPress dependencies
 */
import { __ } from '@wordpress/i18n'
import { Icon } from '@wordpress/components'
import { close, info } from '@wordpress/icons'

/**
 * Internal dependencies
 */
import Button from '../shared/components/Button'
import './FreeTierNotice.scss'

const getCopy = () => ( {
	ready: {
		title: __( 'Your free analysis is ready', 'seo-by-rank-math' ),
		text: __( 'This is a one-time result. To continue tracking your brand every week, choose a Rank Math AI plan.', 'seo-by-rank-math' ),
	},
	week: {
		title: __( 'It\'s been a week since your free analysis', 'seo-by-rank-math' ),
		text: __( 'Your results are now a week old. To continue tracking your brand every week, choose a Rank Math AI plan.', 'seo-by-rank-math' ),
	},
} )

const FreeTierNotice = ( { variant, onSeePlans, onClose } ) => {
	const ns = 'rank-math-ai-visibility-free-notice'
	const { title, text } = getCopy()[ variant ]

	return (
		<div className={ `${ ns } ${ ns }--${ variant }` } role="region" aria-label={ title }>
			<Icon icon={ info } size={ 20 } className={ `${ ns }__icon` } />
			<div className={ `${ ns }__text` }>
				<h3 className={ `${ ns }__title` }>{ title }</h3>
				<p className={ `${ ns }__body` }>{ text }</p>
			</div>
			<div className={ `${ ns }__actions` }>
				<Button variant="primary" className={ `${ ns }__cta` } onClick={ onSeePlans }>
					{ __( 'See AI plans', 'seo-by-rank-math' ) }
				</Button>
				<Button
					variant=""
					className={ `${ ns }__close` }
					onClick={ onClose }
					label={ __( 'Close', 'seo-by-rank-math' ) }
				>
					<Icon icon={ close } size={ 16 } />
				</Button>
			</div>
		</div>
	)
}

export default FreeTierNotice
