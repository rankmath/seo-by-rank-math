/**
 * Site URL shown to users: no protocol, no trailing slash.
 *
 * @since 1.0.284
 *
 * @param {string|null} url Site URL.
 * @return {string} Label, or an empty string.
 */
export const getSiteLabel = ( url ) =>
	( 'string' === typeof url ? url : '' ).replace( /^https?:\/\//i, '' ).replace( /\/+$/, '' )
