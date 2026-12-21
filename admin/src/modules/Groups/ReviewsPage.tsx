import { useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'

import { groupReviewsQuery } from './api'
import { GroupReviewsTable } from './components/GroupReviewsTable/GroupReviewsTable'

const route = getRouteApi('/(app)/groups/$teamId/reviews')

export function GroupReviewsPage() {
  const { teamId } = route.useParams()
  const reviews = useQuery(groupReviewsQuery(teamId))

  return (
    <div className="pt-4">
      <GroupReviewsTable
        teamId={teamId}
        reviews={reviews.data?.items ?? []}
        query={reviews}
      />
    </div>
  )
}
