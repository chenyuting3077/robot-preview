FROM ros:jazzy-ros-base
# urdf_tutorial gives a description package with meshes outside the workspace, under /opt/ros.
RUN apt-get update && apt-get install -y --no-install-recommends ros-jazzy-urdf-tutorial && rm -rf /var/lib/apt/lists/*
