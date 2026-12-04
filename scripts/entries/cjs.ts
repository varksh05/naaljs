// The CommonJS bundle: core and recur together, so require('neramjs') and require('neramjs/recur') share one copy.
export { neram, Neram, Duration, duration, isDuration } from '../../src/index.ts'
export * as recur from '../../src/recur/index.ts'
