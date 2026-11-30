# Oracle entry release gate

This dependent change follows PR #1. The form, reading and account/history UI
now live in the private pusto-sh/oracle repository, served by its Node service.
The ensō homepage remains on GitHub Pages; its renderer and controls are unchanged.

Keep this PR in draft until https://oracle.pusto.sh/ passes the public anonymous
reading and Google save/history/delete journeys tracked by Oracle #8, #9 and #15.
Then publish this change: the homepage links directly to the app and the old
/oracle/ URL redirects with a visible fallback link. The redirect passes no query
string or fragment (no birth details, OAuth codes or questions).
