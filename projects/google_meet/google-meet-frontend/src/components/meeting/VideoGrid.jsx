import VideoCard from './VideoCard.jsx';

export const VideoGrid = ({
  tiles,
  pinnedUserId,
  onTogglePin
}) => {
  const pinnedTile = pinnedUserId
    ? tiles.find((tile) => tile.userId === pinnedUserId)
    : tiles.find((tile) => tile.isScreenSharing);

  if (pinnedTile && tiles.length > 1) {
    const remainingTiles = tiles.filter((t) => t.key !== pinnedTile.key);
    return (
      <div className="flex h-full flex-col gap-3 lg:flex-row">
        <div className="flex-1">
          <VideoCard
            {...pinnedTile}
            isPinned={pinnedUserId === pinnedTile.userId}
            onTogglePin={() => onTogglePin(pinnedTile.userId)}
          />
        </div>

        <div className="flex gap-3 overflow-x-auto pb-1 lg:w-64 lg:flex-col lg:overflow-y-auto lg:pb-0">
          {remainingTiles.map((tile) => (
            <div key={tile.key} className="w-48 shrink-0 lg:w-full">
              <VideoCard
                {...tile}
                compact
                isPinned={pinnedUserId === tile.userId}
                onTogglePin={() => onTogglePin(tile.userId)}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const gridClass =
    tiles.length <= 1
      ? 'grid-cols-1 max-w-4xl mx-auto'
      : tiles.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : tiles.length <= 4
          ? 'grid-cols-1 sm:grid-cols-2'
          : tiles.length <= 6
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

  return (
    <div className={`grid h-full w-full auto-rows-fr gap-3 ${gridClass}`}>
      {tiles.map((tile) => (
        <VideoCard
          key={tile.key}
          {...tile}
          isPinned={pinnedUserId === tile.userId}
          onTogglePin={() => onTogglePin(tile.userId)}
        />
      ))}
    </div>
  );
};

export default VideoGrid;
