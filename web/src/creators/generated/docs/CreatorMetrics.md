
# CreatorMetrics


## Properties

Name | Type
------------ | -------------
`creatorId` | string
`capturedAt` | Date
`followers` | number
`followersDelta7d` | number
`posts30d` | number
`adPosts30d` | number
`engagementRate` | number
`avgViews` | number
`avgLikes` | number
`avgComments` | number
`topicDistribution` | { [key: string]: number; }

## Example

```typescript
import type { CreatorMetrics } from ''

// TODO: Update the object below with actual values
const example = {
  "creatorId": null,
  "capturedAt": null,
  "followers": null,
  "followersDelta7d": null,
  "posts30d": null,
  "adPosts30d": null,
  "engagementRate": null,
  "avgViews": null,
  "avgLikes": null,
  "avgComments": null,
  "topicDistribution": null,
} satisfies CreatorMetrics

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as CreatorMetrics
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


