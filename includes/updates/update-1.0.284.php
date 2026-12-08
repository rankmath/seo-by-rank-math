<?php //phpcs:ignore WordPress.Files.FileName.NotHyphenatedLowercase -- This filename format is intentionally used to match the plugin version.
/**
 * The Updates routine for version 1.0.284
 *
 * @since      1.0.284
 * @package    RankMath
 * @subpackage RankMath\Updates
 * @author     Rank Math <support@rankmath.com>
 */

defined( 'ABSPATH' ) || exit;

/**
 * Delete the Analytics debug log, which could contain Google OAuth tokens in a publicly accessible file.
 */
function rank_math_1_0_284_delete_analytics_debug_log() {
	$uploads = wp_upload_dir();
	$file    = $uploads['basedir'] . '/rank-math/analytics-debug.log';

	if ( file_exists( $file ) ) {
		wp_delete_file( $file );
	}
}
rank_math_1_0_284_delete_analytics_debug_log();
