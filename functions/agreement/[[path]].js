// /agreement/<slug>/: tools/build_agreement.py writes the page, functions/_private.js hands it out.
import { unlisted } from '../_private.js'

export const onRequest = unlisted('agreement')
